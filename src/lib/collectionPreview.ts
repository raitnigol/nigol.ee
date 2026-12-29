import { editionId } from "./recordPath";
import { editionTitle } from "./catalogue";
import type { PublishedRecord } from "./publishedRecord";

type PreviewRecord = Pick<
	PublishedRecord,
	"id" | "artist" | "title" | "image" | "format"
>;
export const previewSize = 4;

export function collectionPreview(records: PublishedRecord[]) {
	const counts = { cd: 0, vinyl: 0, mixed: 0 };
	for (const record of records) counts[record.format]++;

	// Record Room appends new entries in shelf order. It never publishes
	// purchase dates. Count copies above, but show an album only once.
	const covers: PreviewRecord[] = [];
	const seen = new Set<string>();
	const titles = new Set<string>();
	for (
		let i = records.length - 1;
		i >= 0 && covers.length < previewSize;
		i--
	) {
		const { collectionId, title, artist, format, image } = records[i];
		const album = JSON.stringify([artist, editionTitle(title)]);
		if (
			!image ||
			image.endsWith("/placeholder.jpg") ||
			seen.has(collectionId) ||
			titles.has(album)
		)
			continue;
		seen.add(collectionId);
		titles.add(album);
		covers.push({
			id: editionId(records[i]),
			title,
			artist,
			format,
			image
		});
	}
	return { counts, covers };
}

export type CollectionPreview = ReturnType<typeof collectionPreview>;
