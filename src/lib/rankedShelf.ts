import type { RankedTrack } from "./listeningHistory";
import { matchOwnedRecords } from "./matchOwnedRecords";
import type { ShelfRecord } from "./shelfRecord";

type Copy = Pick<
	ShelfRecord,
	| "id"
	| "copyId"
	| "artist"
	| "title"
	| "year"
	| "format"
	| "spotifyType"
	| "spotifyId"
	| "catalogNumber"
>;
type Match = { track: RankedTrack; rank: number; copies: Copy[] };

// Work against this page's public catalogue, independently of the Spotify
// response cache. Do not retain matches or require another Spotify lookup.
export function rankedShelf(
	records: readonly Copy[],
	tracks: readonly RankedTrack[]
) {
	const byCopy = new Map(records.map(row => [row.copyId, row]));
	const candidates = records.map((row, sortOrder) => ({
		...row,
		sortOrder,
		collectionId: row.id
	}));
	const seen = new Set<string>();
	const confirmed: Match[] = [];
	const possible: Match[] = [];
	tracks.forEach((track, index) => {
		if (seen.has(track.id)) return;
		seen.add(track.id);
		const album = track.album;
		if (!album) return;
		const hits = matchOwnedRecords(candidates, {
			album: {
				id: album.id,
				name: album.name,
				artists: album.artists.map(name => ({ name })),
				release_date: track.year ?? undefined
			}
		});
		const exact: Copy[] = [],
			other: Copy[] = [];
		for (const hit of hits) {
			const copy = byCopy.get(hit.copyId)!;
			if (
				album.id &&
				copy.spotifyType === "album" &&
				copy.spotifyId === album.id
			)
				exact.push(copy);
			else other.push(copy);
		}
		if (exact.length)
			confirmed.push({ track, rank: index + 1, copies: exact });
		if (other.length)
			possible.push({ track, rank: index + 1, copies: other });
	});
	return { confirmed, possible, total: seen.size };
}

export function copyLabel(copies: Copy[], index: number) {
	const copy = copies[index];
	const same = copies.filter(c => c.format === copy.format);
	const number = copy.catalogNumber?.split(" / ")[0];
	if (same.length === 1) return "";
	if (
		number &&
		same.filter(c => c.catalogNumber?.split(" / ")[0] === number).length ===
			1
	)
		return " " + number;
	return " #" + (same.indexOf(copy) + 1);
}
