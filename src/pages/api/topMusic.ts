import { NextApiRequest, NextApiResponse } from "next";

import {
	projectListeningHistory,
	type Rankings,
	type ListeningHistory
} from "../../lib/listeningHistory";
import { withSpotifyUserClient } from "../../lib/spotifyUserServer";

export type TopMusicResponseSuccess = {
	short: SpotifyApi.UsersTopTracksResponse;
	medium: SpotifyApi.UsersTopTracksResponse;
	long: SpotifyApi.UsersTopTracksResponse;
	/** Past-year top artists (used by the artists carousel). */
	artists: SpotifyApi.UsersTopArtistsResponse;
	/** Top artists by time range — used for genre summaries. */
	artistsByRange: {
		short: SpotifyApi.UsersTopArtistsResponse;
		medium: SpotifyApi.UsersTopArtistsResponse;
		long: SpotifyApi.UsersTopArtistsResponse;
	};
};
export type TopMusicResponseError = { error: string };
export type TopMusicResponse = TopMusicResponseSuccess | TopMusicResponseError;

// A retry should only need the failed lookups. A fulfilled empty list is valid.
function rankingCache<T extends { items: unknown[] }>(
	valid: (response: T) => boolean
) {
	let entry: { body: T; expires: number } | undefined;
	return async (read: () => Promise<{ body: T }>) => {
		if (entry && entry.expires > Date.now()) return entry.body;
		try {
			const { body } = await read();
			if (!Array.isArray(body?.items) || !valid(body)) return;
			entry = { body, expires: Date.now() + 24 * 60 * 60 * 1000 };
			return body;
		} catch {
			return undefined;
		}
	};
}
// Invalid data in one range must not poison the other five for a day.
function validTracks({ items }: SpotifyApi.UsersTopTracksResponse) {
	return items.every(
		track =>
			track?.id &&
			typeof track.name === "string" &&
			track.external_urls?.spotify &&
			Array.isArray(track.album?.images) &&
			(!track.album.release_date ||
				typeof track.album.release_date === "string") &&
			Array.isArray(track.artists) &&
			track.artists.every(artist => typeof artist?.name === "string")
	);
}
function validArtists({ items }: SpotifyApi.UsersTopArtistsResponse) {
	return items.every(
		artist =>
			artist?.id &&
			typeof artist.name === "string" &&
			artist.external_urls?.spotify &&
			(artist.genres == null ||
				(Array.isArray(artist.genres) &&
					artist.genres.every(genre => typeof genre === "string")))
	);
}
const shortTracks = rankingCache(validTracks);
const mediumTracks = rankingCache(validTracks);
const longTracks = rankingCache(validTracks);
const shortArtists = rankingCache(validArtists);
const mediumArtists = rankingCache(validArtists);
const longArtists = rankingCache(validArtists);

async function fetchRankings(): Promise<Rankings> {
	const [short, medium, long, artistsShort, artistsMedium, artistsLong] =
		await withSpotifyUserClient(api =>
			Promise.all([
				shortTracks(() =>
					api.getMyTopTracks({ limit: 24, time_range: "short_term" })
				),
				mediumTracks(() =>
					api.getMyTopTracks({ limit: 24, time_range: "medium_term" })
				),
				longTracks(() =>
					api.getMyTopTracks({ limit: 24, time_range: "long_term" })
				),
				shortArtists(() =>
					api.getMyTopArtists({ limit: 24, time_range: "short_term" })
				),
				mediumArtists(() =>
					api.getMyTopArtists({
						limit: 24,
						time_range: "medium_term"
					})
				),
				longArtists(() =>
					api.getMyTopArtists({ limit: 24, time_range: "long_term" })
				)
			])
		);
	return {
		tracks: { short, medium, long },
		artists: {
			short: artistsShort,
			medium: artistsMedium,
			long: artistsLong
		}
	};
}

let inFlight: Promise<Rankings> | undefined;
export default async function handler(
	req: NextApiRequest,
	res: NextApiResponse<TopMusicResponse | ListeningHistory>
) {
	if (req.method !== "GET") {
		res.setHeader("Allow", "GET");
		res.status(405).json({ error: "Method not allowed." });
		return;
	}

	try {
		inFlight ??= fetchRankings().finally(() => {
			inFlight = undefined;
		});
		const rankings = await inFlight;
		const { short, medium, long } = rankings.tracks;
		const artists = rankings.artists;
		if (
			req.query.view === "history" &&
			(short || medium || long || artists.long)
		) {
			const history = projectListeningHistory(rankings);
			res.setHeader(
				"Cache-Control",
				history.unavailable
					? "no-store"
					: "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400"
			);
			res.status(200).json(history);
			return;
		}
		// Legacy consumers require the complete Spotify response.
		if (
			!short ||
			!medium ||
			!long ||
			!artists.short ||
			!artists.medium ||
			!artists.long
		) {
			throw new Error("Incomplete Spotify rankings");
		}
		res.setHeader(
			"Cache-Control",
			"public, s-maxage=3600, stale-while-revalidate=86400"
		);
		res.status(200).json({
			short,
			medium,
			long,
			artists: artists.long,
			artistsByRange: {
				short: artists.short,
				medium: artists.medium,
				long: artists.long
			}
		});
	} catch (err) {
		const message = err instanceof Error ? err.message : "Unknown error";
		console.error(`Unable to load Spotify listening data: ${message}`);
		res.setHeader("Cache-Control", "no-store");
		res.status(503).json({
			error: "Spotify listening data is temporarily unavailable."
		});
	}
}
