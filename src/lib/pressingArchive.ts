import archive from "../../data/generated/pressingArchive.json";
import { confirmedRelease } from "./confirmedRelease";
import type { PublishedRecord } from "./publishedRecord";

export interface PressingArchive {
	releaseId: string;
	genres: string[];
	styles: string[];
	tracks: {
		position: string;
		title: string;
		duration?: string;
		artist?: string;
		featuring?: string;
		heading?: string;
	}[];
	manufacturing: { role: string; name: string }[];
	identifiers: { type: string; value: string; description?: string }[];
}

export type ArchiveEntry = Omit<PressingArchive, "releaseId"> & {
	format: string;
	mediaCount: number;
	audioCount: number;
};

// Keep this index on the server. Client components import only the types.
// Resolve a published row first, including after a change to the live feed.
const entries: Record<string, ArchiveEntry> = archive;
export function pressingArchive(
	row: PublishedRecord
): PressingArchive | undefined {
	const releaseId = confirmedRelease(row);
	if (!releaseId) return;
	const entry = entries[releaseId];
	if (
		!entry ||
		entry.format !== row.format ||
		(row.mediaCount !== null && entry.mediaCount !== row.mediaCount) ||
		(row.tracks !== null && entry.audioCount !== row.tracks)
	)
		return;
	const { tracks, manufacturing, identifiers, genres, styles } = entry;
	return { releaseId, tracks, manufacturing, identifiers, genres, styles };
}
