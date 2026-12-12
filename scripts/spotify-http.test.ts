import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";

import { requestSpotifyToken } from "../src/lib/spotifyHttp";
import { withSpotifyClient } from "../src/lib/spotifyServer";
import { withSpotifyUserClient } from "../src/lib/spotifyUserServer";

const TOKEN_URL = "https://accounts.spotify.com/api/token";

function mockSpotify(
	t: TestContext,
	respond: (request: Request, url: URL) => Response | Promise<Response>
) {
	const credentials = {
		SPOTIFY_CLIENT_ID: `client-${t.name}`,
		SPOTIFY_CLIENT_SECRET: "test-secret",
		SPOTIFY_REFRESH_TOKEN: "test-refresh"
	};

	for (const [key, value] of Object.entries(credentials)) {
		const previous = process.env[key];
		process.env[key] = value;
		t.after(() => {
			if (previous === undefined) delete process.env[key];
			else process.env[key] = previous;
		});
	}

	return t.mock.method(
		globalThis,
		"fetch",
		async (input: RequestInfo | URL, init?: RequestInit) => {
			const signal =
				init?.signal ??
				(input instanceof Request ? input.signal : undefined);
			assert.ok(
				signal instanceof AbortSignal,
				"Spotify request must have an abort signal"
			);
			const request = new Request(input, init);
			const url = new URL(request.url);
			if (request.url !== TOKEN_URL) {
				assert.equal(url.origin, "https://api.spotify.com");
				assert.equal(request.method, "GET");
			}
			return respond(request, url);
		}
	);
}

function token(accessToken: string) {
	return Response.json({
		access_token: accessToken,
		token_type: "Bearer",
		expires_in: 3600
	});
}

test("concurrent user playback requests share a refresh and retain the recent track after a 204", async t => {
	let grants = 0;
	const recent = {
		items: [
			{ track: { id: "last-track" }, played_at: "2026-08-01T10:00:00Z" }
		]
	};
	mockSpotify(t, async (request, url) => {
		if (url.href === TOKEN_URL) {
			grants++;
			assert.equal(request.method, "POST");
			const params = new URLSearchParams(await request.text());
			assert.equal(params.get("grant_type"), "refresh_token");
			assert.equal(params.get("refresh_token"), "test-refresh");
			return token("user-access");
		}
		assert.equal(
			request.headers.get("authorization"),
			"Bearer user-access"
		);
		if (url.pathname === "/v1/me/player/currently-playing")
			return new Response(null, { status: 204 });
		assert.equal(url.pathname, "/v1/me/player/recently-played");
		assert.equal(url.searchParams.get("limit"), "1");
		return Response.json(recent);
	});

	const reads = await Promise.all(
		[1, 2, 3].map(() =>
			withSpotifyUserClient(async client => {
				const current = await client.getMyCurrentPlayingTrack();
				assert.ok(!current.body?.item);
				return (await client.getMyRecentlyPlayedTracks({ limit: 1 }))
					.body;
			})
		)
	);
	assert.deepEqual(reads, [recent, recent, recent]);
	assert.equal(grants, 1);
});

test("app and user calls use separate grants and preserve query parameters and response bodies", async t => {
	const grants: string[] = [];
	const lookups: [string, string, Record<string, string>][] = [];
	mockSpotify(t, async (request, url) => {
		if (url.href === TOKEN_URL) {
			const form = new URLSearchParams(await request.text());
			const grantType = form.get("grant_type")!;
			grants.push(grantType);
			return token(grantType);
		}
		const auth = request.headers.get("authorization")!;
		lookups.push([
			url.pathname,
			auth,
			Object.fromEntries(url.searchParams)
		]);
		return Response.json({ probe: url.pathname });
	});

	const artist = await withSpotifyClient(client =>
		client.getArtist("artist-id")
	);
	assert.deepEqual(artist.body, { probe: "/v1/artists/artist-id" });
	const top = await withSpotifyUserClient(client =>
		client.getMyTopArtists({ time_range: "medium_term", limit: 24 })
	);
	assert.deepEqual(top.body, { probe: "/v1/me/top/artists" });
	assert.deepEqual(grants.sort(), ["client_credentials", "refresh_token"]);
	const app = "Bearer client_credentials";
	assert.deepEqual(lookups, [
		["/v1/artists/artist-id", app, {}],
		[
			"/v1/me/top/artists",
			"Bearer refresh_token",
			{ time_range: "medium_term", limit: "24" }
		]
	]);
});

test("rate-limit failures retain HTTP status and Retry-After", async t => {
	mockSpotify(t, (_request, url) =>
		url.href === TOKEN_URL
			? token("access")
			: Response.json(
					{ error: { status: 429, message: "Rate limit exceeded" } },
					{ status: 429, headers: { "Retry-After": "9" } }
			  )
	);
	await assert.rejects(
		withSpotifyClient(client => client.getArtist("artist-id")),
		error => {
			const failure = error as {
				statusCode?: number;
				headers?: Record<string, string>;
			};
			assert.equal(failure.statusCode, 429);
			assert.equal(failure.headers?.["retry-after"], "9");
			return true;
		}
	);
});

test("a failed grant can recover and a changed refresh token invalidates cached authorization", async t => {
	const grants: string[] = [];
	mockSpotify(t, async (request, url) => {
		if (url.href === TOKEN_URL) {
			const form = new URLSearchParams(await request.text());
			const refresh = form.get("refresh_token")!;
			grants.push(refresh);
			if (grants.length === 1)
				return Response.json(
					{ error: "temporarily_unavailable" },
					{ status: 503 }
				);
			return token(`access-${refresh}`);
		}
		return Response.json({
			authorization: request.headers.get("authorization")
		});
	});
	const read = () =>
		withSpotifyUserClient(client =>
			client.getMyTopTracks({ limit: 1, time_range: "short_term" })
		);
	await assert.rejects(read());
	assert.deepEqual((await read()).body, {
		authorization: "Bearer access-test-refresh"
	});
	process.env.SPOTIFY_REFRESH_TOKEN = "new-refresh";
	assert.deepEqual((await read()).body, {
		authorization: "Bearer access-new-refresh"
	});
	assert.deepEqual(grants, ["test-refresh", "test-refresh", "new-refresh"]);
});

test("the authorization code exchange uses HTTP Basic and the exact registered redirect URI", async t => {
	const redirect = "http://127.0.0.1:53682/callback";
	const code = "code+with/reserved=characters";
	mockSpotify(t, async (request, url) => {
		assert.equal(url.href, TOKEN_URL);
		assert.equal(request.method, "POST");
		const basic = Buffer.from("client-id:client-secret").toString("base64");
		assert.equal(request.headers.get("authorization"), `Basic ${basic}`);
		assert.match(
			request.headers.get("content-type") ?? "",
			/^application\/x-www-form-urlencoded/
		);
		assert.deepEqual(
			Object.fromEntries(new URLSearchParams(await request.text())),
			{
				grant_type: "authorization_code",
				redirect_uri: redirect,
				code
			}
		);
		return Response.json({
			access_token: "access",
			expires_in: 3600,
			refresh_token: "refresh"
		});
	});
	const response = await requestSpotifyToken(
		{ clientId: "client-id", clientSecret: "client-secret" },
		{ grant_type: "authorization_code", redirect_uri: redirect, code }
	);
	assert.equal(response.refresh_token, "refresh");
});

test("an invalid grant response is rejected before a resource request and does not poison the cache", async t => {
	let tokenRequests = 0;
	let resourceRequests = 0;
	mockSpotify(t, (request, url) => {
		if (url.href === TOKEN_URL) {
			tokenRequests++;
			return tokenRequests === 1
				? Response.json({ access_token: "unusable", expires_in: 0 })
				: token("recovered");
		}
		resourceRequests++;
		assert.equal(request.headers.get("authorization"), "Bearer recovered");
		return Response.json({ id: "artist-id" });
	});
	const read = () =>
		withSpotifyClient(client => client.getArtist("artist-id"));
	await assert.rejects(read());
	assert.equal(resourceRequests, 0);
	assert.equal((await read()).body.id, "artist-id");
	assert.equal(tokenRequests, 2);
});

test("concurrent listening history requests share six Spotify lookups and can retry a failure", async t => {
	const { default: handler } = await import("../src/pages/api/topMusic");
	let requests = 0;
	let failed = true;
	t.mock.method(console, "error", () => {});
	mockSpotify(t, (_request, url) => {
		if (url.href === TOKEN_URL) return token("chart-access");
		requests++;
		if (failed) return new Response(null, { status: 503 });
		return Response.json({ items: [] });
	});
	async function read() {
		let statusCode = 0;
		const response = {
			setHeader() {},
			status(code: number) {
				statusCode = code;
				return this;
			},
			json() {}
		};
		await handler(
			{ method: "GET", query: { view: "history" } } as Parameters<
				typeof handler
			>[0],
			response as unknown as Parameters<typeof handler>[1]
		);
		return statusCode;
	}
	assert.deepEqual(await Promise.all([read(), read()]), [503, 503]);
	assert.equal(requests, 6);
	failed = false;
	assert.deepEqual(
		await Promise.all([read(), read(), read()]),
		[200, 200, 200]
	);
	assert.equal(requests, 12);
	assert.equal(await read(), 200);
	assert.equal(requests, 12);
});

test("one unavailable Spotify range leaves the others usable and only that lookup retries", async t => {
	const { default: handler } = await import("../src/pages/api/topMusic");
	let now = Date.now();
	t.mock.method(Date, "now", () => now);
	t.mock.method(console, "error", () => {});
	let missing = "";
	const calls: string[] = [];
	mockSpotify(t, (_request, url) => {
		if (url.href === TOKEN_URL) return token("chart-access");
		const kind = url.pathname.split("/").at(-1);
		const range = url.searchParams.get("time_range")?.split("_")[0];
		const key = kind + "-" + range;
		calls.push(key);
		if (missing === key && key === "tracks-medium")
			return Response.json({ items: [null] });
		if (missing === key) return new Response(null, { status: 503 });
		const item = {
			id: key,
			name: key,
			external_urls: { spotify: "https://open.spotify.com/" },
			genres: [range],
			artists: [{ name: "Artist" }],
			album: { images: [] }
		};
		return Response.json({ items: [item] });
	});
	async function read(view = "history") {
		let status = 0,
			policy = "";
		let data: unknown;
		const response = {
			setHeader(name: string, value: string) {
				if (name === "Cache-Control") policy = value;
			},
			status(code: number) {
				status = code;
				return this;
			},
			json(value: unknown) {
				data = value;
			}
		};
		await handler(
			{ method: "GET", query: { view } } as Parameters<typeof handler>[0],
			response as unknown as Parameters<typeof handler>[1]
		);
		return {
			status,
			policy,
			data: data as import("../src/lib/listeningHistory").ListeningHistory
		};
	}
	for (const kind of ["tracks", "artists"])
		for (const range of ["short", "medium", "long"]) {
			now += 25 * 60 * 60 * 1000;
			calls.length = 0;
			missing = kind + "-" + range;
			const [partial, legacy] = await Promise.all([read(), read("raw")]);
			assert.equal(calls.length, 6);
			assert.equal(legacy.status, 503);
			assert.equal(legacy.policy, "no-store");
			assert.equal(partial.status, 200);
			assert.equal(partial.policy, "no-store");
			assert.deepEqual(partial.data.unavailable, {
				tracks: [],
				artists: [],
				[kind]: [range]
			});
			for (const key of ["short", "medium", "long"] as const) {
				assert.equal(
					partial.data.tracks[key].length,
					missing === "tracks-" + key ? 0 : 1
				);
				assert.deepEqual(
					partial.data.genres[key],
					missing === "artists-" + key ? [] : [key]
				);
			}
			assert.equal(
				partial.data.artists.length,
				missing === "artists-long" ? 0 : 1
			);
			const failed = missing;
			missing = "";
			const [fixed, complete] = await Promise.all([read(), read("raw")]);
			assert.equal(fixed.status, 200);
			assert.match(fixed.policy, /public/);
			assert.equal(fixed.data.unavailable, undefined);
			assert.equal(complete.status, 200);
			assert.ok("artistsByRange" in complete.data);
			assert.deepEqual(calls.slice(6), [failed]);
		}
});

test("retries on another instance cannot remove an already displayed chart", async () => {
	const { mergeHistory } = await import("../src/lib/listeningHistory");
	const artist = {
		id: "artist",
		name: "Artist",
		url: "https://open.spotify.com/",
		image: null
	};
	const track = { ...artist, artists: "Artist", year: null };
	const previous = {
		tracks: { short: [], medium: [track], long: [] },
		genres: { short: [], medium: [], long: ["rap"] },
		artists: [artist],
		unavailable: { tracks: ["short" as const], artists: [] }
	};
	const result = mergeHistory(previous, {
		tracks: { short: [track], medium: [], long: [] },
		genres: { short: [], medium: [], long: [] },
		artists: [],
		unavailable: { tracks: ["medium"], artists: ["long"] }
	});
	assert.equal(result.unavailable, undefined);
	assert.deepEqual(result.artists, [artist]);
	assert.deepEqual(result.genres.long, ["rap"]);
	assert.deepEqual(result.tracks.short, [track]);
	assert.deepEqual(result.tracks.medium, [track]);
});
