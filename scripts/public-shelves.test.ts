import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { test, type TestContext } from "node:test";
import { GET } from "../src/app/api/shelves/v1/route";
import { projectShelves } from "../src/lib/projectShelves";

const copy = {
	id: "lp-release",
	copyId: "copy-2",
	title: "Test record",
	artist: "Artist",
	format: "vinyl",
	editionConfirmed: true,
	catalogNumber: "LS-100",
	packaging: "Gatefold",
	sortOrder: 753
};
const second = { ...copy, id: "lp-another", copyId: "copy-1" };

test("only permitted metadata goes into the ordered items and the digest", () => {
	const publicCopy = {
		...copy,
		title: "  Test record  ",
		mediaCount: 2,
		collectionId: "private",
		notes: "private",
		image: "https://private.example",
		spotifyUrl: "private",
		signed: true,
		status: "loaned",
		store: "private",
		location: "private",
		price: 3,
		source: "private",
		imageSource: "private",
		loanedTo: "private",
		orderId: "private",
		archived: false,
		published: true,
		label: "private",
		front: { kind: "asset", assetId: "private" },
		spine: { kind: "estimated" },
		back: "private"
	};
	const expected = [
		{
			copyId: "copy-2",
			id: "lp-release",
			format: "vinyl",
			artist: "Artist",
			title: "Test record",
			year: null,
			catalogNumber: "LS-100",
			editionConfirmed: true,
			package: {
				kind: "gatefold",
				heightMm: 315,
				depthMm: 315,
				thicknessMm: 6,
				basis: "estimated"
			},
			front: { kind: "label" },
			spine: { kind: "label" },
			back: null
		}
	];
	const output = projectShelves([publicCopy]);
	assert.deepEqual(output, {
		schemaVersion: 1,
		revision: createHash("sha256")
			.update(JSON.stringify(expected))
			.digest("hex"),
		items: expected
	});
	assert.deepEqual(output, projectShelves([copy]));
	assert.notEqual(
		output.revision,
		projectShelves([{ ...copy, title: "Renamed" }]).revision
	);
});

test("invisible copies and private edits cannot change validation, order or revision", () => {
	const base = projectShelves([copy]);
	const privateRows = [
		{ published: false },
		{ published: 0 },
		{ published: "false" },
		{ published: null },
		{ archived: true },
		{ archived: 1 },
		{ archived: "0" },
		{ archived: null },
		{ status: "sold" },
		{ status: "ordered" },
		{ status: "wanted" },
		{ status: "" }
	];
	for (const flags of privateRows) {
		assert.deepEqual(projectShelves([{ ...copy, ...flags }, copy]), base);
		assert.deepEqual(
			projectShelves([
				{ ...flags, title: null, sortOrder: -1e9 },
				{ ...copy, sortOrder: 1 }
			]),
			base
		);
	}
	for (const status of ["owned", "loaned"])
		assert.deepEqual(
			projectShelves([{ ...copy, status, published: 1, archived: 0 }]),
			base
		);
});

test("public sequence resolves ties by title and permalink with one entry per physical copy", () => {
	const first = {
		...copy,
		id: "cd-other",
		copyId: "copy-3",
		format: "cd",
		title: "Album"
	};
	const last = {
		...copy,
		id: "lp-last",
		copyId: "copy-4",
		sortOrder: 754,
		title: "A"
	};
	const a = projectShelves([last, copy, first, second]);
	const b = projectShelves([second, first, copy, last]);
	assert.deepEqual(a, b);
	assert.deepEqual(
		a.items.map(i => i.copyId),
		["copy-3", "copy-1", "copy-2", "copy-4"]
	);
	assert.notEqual(
		a.revision,
		projectShelves([{ ...last, sortOrder: 0 }, copy, first, second])
			.revision
	);
});

test("estimates distinguish supported, unconfirmed and overflow packages", () => {
	const cases = [
		["cd", true, null, "jewel", 125, 142, 10.4],
		["cd", true, "Jewel Case", "jewel", 125, 142, 10.4],
		["cd", true, "Super Jewel Box", "jewel", 125, 142, 10.4],
		["cd", true, " SUPER JEWEL BOX ", "jewel", 125, 142, 10.4],
		["cd", true, "Super Jewel Box Plus", "unknown", 0, 0, 0],
		["vinyl", true, "Super Jewel Box", "unknown", 0, 0, 0],
		["cd", true, "Double jewel case", "double", 125, 142, 24],
		["cd", false, "Double CD", "jewel", 125, 142, 10.4],
		["cd", true, "2CD digipak", "unknown", 0, 0, 0],
		["vinyl", false, "Gatefold", "single", 315, 315, 3.5],
		["vinyl", true, "gatefold sleeve", "gatefold", 315, 315, 6],
		["vinyl", true, "Box set", "unknown", 0, 0, 0],
		["cd", true, "Digipak", "digipak", 125, 140, 7],
		["cd", false, "Digipak", "jewel", 125, 142, 10.4],
		["mixed", false, null, "unknown", 0, 0, 0]
	] as const;
	for (const [
		format,
		editionConfirmed,
		packaging,
		kind,
		heightMm,
		depthMm,
		thicknessMm
	] of cases) {
		const row = projectShelves([
			{ ...copy, format, editionConfirmed, packaging }
		]).items[0];
		assert.deepEqual(row.package, {
			kind,
			heightMm,
			depthMm,
			thicknessMm,
			basis: "estimated"
		});
		assert.equal(row.catalogNumber, editionConfirmed ? "LS-100" : null);
	}
});

test("ambiguous identifiers and any malformed visible entry reject the entire snapshot", () => {
	for (const bad of [
		{},
		null,
		[null],
		[[]],
		[copy, { ...second, copyId: copy.copyId }],
		[copy, { ...second, id: copy.id }],
		...[
			{ id: "." },
			{ id: "../private" },
			{ copyId: "" },
			{ copyId: "a".repeat(257) },
			{ format: "stream" },
			{ artist: " " },
			{ title: "Invalid\nTitle" },
			{ year: 2001 },
			{ sortOrder: NaN },
			{ sortOrder: "10" },
			{ editionConfirmed: 1 },
			{ catalogNumber: { secret: true } },
			{ packaging: [] }
		].map(fields => [copy, { ...second, ...fields }])
	])
		assert.throws(
			() => projectShelves(bad),
			/Invalid published shelf data/
		);
});

const plinth = "https://plinth-listening-deck.nixol.chatgpt.site";
const token = "unit-test-only";
const url = "https://www.nigol.ee/api/shelves/v1?url=https://ignored.example";
const request = (origin?: string) =>
	new Request(url, {
		headers: {
			...(origin ? { Origin: origin } : {}),
			Cookie: "session=private",
			Authorization: "private"
		}
	});
function mockSource(t: TestContext, next: () => Response) {
	const values: Record<string, string> = {
		PLINTH_ORIGIN: plinth,
		PLINTH_SHELVES_ENABLED: "1",
		RECORD_ROOM_READ_TOKEN: token
	};
	for (const [key, value] of Object.entries(values)) {
		const old = process.env[key];
		t.after(() => {
			if (old === undefined) delete process.env[key];
			else process.env[key] = old;
		});
		process.env[key] = value;
	}
	return t.mock.method(globalThis, "fetch", async () => next());
}

test("the actual route rechecks publication on every call and never forwards visitor credentials", async t => {
	let rows: unknown[] = [];
	const fetcher = mockSource(t, () => Response.json(rows));
	for (const [next, expected] of [
		[[copy], [copy]],
		[
			[copy, second],
			[copy, second]
		],
		[[{ ...copy, published: 0 }, second], [second]],
		[[{ ...second, archived: 1 }], []],
		[[], []]
	] as const) {
		rows = [...next];
		const response = await GET(request(plinth));
		assert.equal(response.status, 200);
		assert.deepEqual(await response.json(), projectShelves(expected));
		assert.equal(response.headers.get("Vary"), "Origin");
		assert.equal(
			response.headers.get("Access-Control-Allow-Origin"),
			plinth
		);
		assert.equal(
			response.headers.has("Access-Control-Allow-Credentials"),
			false
		);
		assert.match(response.headers.get("Cache-Control")!, /no-store/);
	}
	assert.equal(fetcher.mock.callCount(), 5);
	for (const { arguments: args } of fetcher.mock.calls) {
		const [target, init] = args;
		assert.equal(
			target,
			"https://pohhuy-record-room.nixol.chatgpt.site/api/collection"
		);
		assert.equal(init?.cache, "no-store");
		assert.equal(init?.redirect, "error");
		assert.ok(init?.signal);
		assert.deepEqual(init?.headers, {
			Accept: "application/json",
			"OAI-Sites-Authorization": "Bearer " + token
		});
	}
});

test("an absent token, upstream failure or invalid projection never returns stale or build-time data", async t => {
	let reply = () => Response.json([copy]);
	const fetcher = mockSource(t, () => reply());
	async function unavailable() {
		const response = await GET(request(plinth));
		assert.equal(response.status, 503);
		assert.match(response.headers.get("Cache-Control")!, /no-store/);
		assert.equal(
			response.headers.get("Access-Control-Allow-Origin"),
			plinth
		);
		assert.deepEqual(await response.json(), {
			error: "shelves_unavailable"
		});
	}
	for (const failure of [
		() => Response.json([copy], { status: 401 }),
		() => Response.json([copy], { status: 206 }),
		() => new Response("[]", { headers: { "Content-Type": "text/plain" } }),
		() =>
			new Response("[", {
				headers: { "Content-Type": "application/json" }
			}),
		() => Response.json([copy, copy]),
		() => {
			throw new Error("private provider error");
		}
	]) {
		reply = () => Response.json([copy]);
		assert.deepEqual(
			await (await GET(request())).json(),
			projectShelves([copy])
		);
		reply = failure;
		await unavailable();
	}
	const count = fetcher.mock.callCount();
	delete process.env.RECORD_ROOM_READ_TOKEN;
	await unavailable();
	assert.equal(fetcher.mock.callCount(), count);
});

test("default-off gate and exact credential-free HTTPS CORS allowance", async t => {
	const fetcher = mockSource(t, () => Response.json([copy]));
	delete process.env.PLINTH_SHELVES_ENABLED;
	const disabled = await GET(request(plinth));
	assert.equal(disabled.status, 404);
	assert.match(disabled.headers.get("Cache-Control")!, /no-store/);
	assert.equal(fetcher.mock.callCount(), 0);
	process.env.PLINTH_SHELVES_ENABLED = "1";
	for (const origin of [
		undefined,
		plinth + ".invalid",
		plinth + ":8080",
		"null",
		"http://plinth.example"
	]) {
		const res = await GET(request(origin));
		assert.equal(res.headers.has("Access-Control-Allow-Origin"), false);
	}
	for (const bad of [
		"*",
		"null",
		plinth + "/path",
		"http://plinth.example"
	]) {
		process.env.PLINTH_ORIGIN = bad;
		assert.equal(
			(await GET(request(bad))).headers.has(
				"Access-Control-Allow-Origin"
			),
			false
		);
	}
});
