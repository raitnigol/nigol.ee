import { collectorNote } from "../data/collectorNotes";
import photos from "../data/pressingPhotos.json";
import { editionId } from "./recordPath";
import type { PublishedRecord } from "./publishedRecord";
import type { Locale } from "./i18n";
import { pressingArchive } from "./pressingArchive";
import { relatedRecords } from "./relatedRecords";

const captions = {
	back: { en: "Back cover", et: "Tagakaas" },
	disc: { en: "Disc face", et: "Plaadi etikett" },
	hub: { en: "Disc centre", et: "Plaadi keskosa" },
	insert: { en: "Insert", et: "Vaheleht" },
	case: { en: "Packaging", et: "Ümbris" },
	booklet: { en: "Booklet", et: "Buklett" },
	inner: { en: "Inside the case", et: "Ümbrise sisekülg" }
};
type View = keyof typeof captions;
const galleries = new Map<string, Partial<Record<View, string>>>(
	Object.entries(photos)
);

export function recordExtras(
	rows: PublishedRecord[],
	record: PublishedRecord,
	locale: Locale,
	scope: "copy" | "edition"
) {
	const journal =
		scope === "copy"
			? [record]
			: rows.filter(r => editionId(r) === editionId(record));
	const details = journal.every(row => pressingArchive(row))
		? pressingArchive(record)
		: undefined;
	const notes = journal.flatMap(row => collectorNote(row, locale) ?? []);
	const gallery = details ? galleries.get(details.releaseId) : undefined;
	const images = gallery
		? (Object.keys(gallery) as View[]).flatMap(view => {
				const src = gallery[view];
				return src && src !== record.image
					? [{ src, alt: captions[view][locale] }]
					: [];
		  })
		: [];
	return {
		details,
		notes,
		images,
		related: relatedRecords(rows, record, locale)
	};
}
export type RecordExtras = ReturnType<typeof recordExtras>;
