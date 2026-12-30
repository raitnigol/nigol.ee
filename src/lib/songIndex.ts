import { pressingArchive } from "./pressingArchive";
import type { PublishedRecord } from "./publishedRecord";
import { editionId } from "./recordPath";
import type { Song } from "./trackSearch";

// One compact list per public edition, including when there are several copies.
// Import this module in server routes only, never in the browser matcher.
export function songIndex(records: readonly PublishedRecord[]) {
	const index = new Map<string, Song[]>();
	const conflicts = new Set<string>();
	for (const record of records) {
		const key = editionId(record);
		const release = pressingArchive(record);
		if (!release?.tracks.length) conflicts.add(key);
		else if (!index.has(key))
			index.set(
				key,
				release.tracks.map(({ position, title }) => [position, title])
			);
	}
	// Withhold the shared list if another copy contradicts the archive.
	for (const key of conflicts) index.delete(key);
	return index;
}
