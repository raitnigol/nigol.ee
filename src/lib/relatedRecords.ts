import { editionTitle } from "./catalogue";
import { publicShelves } from "./handpicked";
import { pressingArchive } from "./pressingArchive";
import { editionId, recordPath } from "./recordPath";
import type { PublishedRecord } from "./publishedRecord";
import { translator, type Locale } from "./i18n";

// Only current, public catalogue entries can be destinations. Other pressings
// of this album already have their own comparison table.
export function relatedRecords(
	rows: PublishedRecord[],
	source: PublishedRecord,
	locale: Locale
) {
	const t = translator(locale);
	const current = pressingArchive(source);
	const shelves = publicShelves(rows, locale).filter(s =>
		s.records.some(r => editionId(r) === editionId(source))
	);
	const label = source.label?.trim().toLowerCase();
	const album = editionTitle(source.title);
	const seen = new Set([editionId(source)]);
	const matches = [];
	for (const row of rows) {
		const id = editionId(row);
		if (seen.has(id) || id !== row.id) continue;
		seen.add(id);
		const sameArtist = source.artist === row.artist;
		const title = editionTitle(row.title);
		if (sameArtist && title === album) continue;
		const shelf = shelves.find(s =>
			s.records.some(r => editionId(r) === id)
		);
		const other = current && pressingArchive(row);
		const style = other?.styles.find(v => current?.styles.includes(v));
		const sharedLabel = label && label === row.label?.trim().toLowerCase();
		const genre = other?.genres.find(v => current?.genres.includes(v));
		const gap =
			source.year && row.year
				? Math.abs(Number(source.year) - Number(row.year))
				: Infinity;
		const sameFormat = source.format === row.format;
		let priority: number, reason: string;
		if (sameArtist) {
			priority = 0;
			reason = t("Same artist", "Sama artist");
		} else if (shelf) {
			priority = 1;
			reason = shelf.name;
		} else if (sharedLabel) {
			priority = 2;
			reason = t("Same label", "Sama plaadifirma");
		} else if (style) {
			priority = 3;
			reason = style;
		} else if (genre) {
			priority = 4;
			reason = genre;
		} else if (gap === 0 && sameFormat) {
			priority = 5;
			reason = t("Same year and format", "Sama aasta ja formaat");
		} else continue;
		matches.push({
			priority,
			gap,
			sameFormat,
			album: JSON.stringify([row.artist, title]),
			row,
			reason
		});
	}
	matches.sort(
		(a, b) =>
			a.priority - b.priority ||
			a.gap - b.gap ||
			Number(b.sameFormat) - Number(a.sameFormat) ||
			a.row.title.localeCompare(b.row.title, locale)
	);
	const albums = new Set<string>();
	const links = [];
	for (const { row, reason, album } of matches) {
		if (albums.has(album)) continue;
		albums.add(album);
		links.push({
			href: recordPath(row),
			title: row.title,
			artist: row.artist,
			year: row.year,
			format: row.format,
			image: row.image,
			reason
		});
		if (links.length === 3) break;
	}
	return links;
}
