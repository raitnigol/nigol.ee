import {
	artistCounts,
	artistPath,
	indexedMatcher,
	matcher,
	normalizeSearch,
	recordTerms,
	type RecordTerms
} from "./catalogue";
import { songLink, type Song, type SongIndex } from "./trackSearch";
import type { PublishedRecord } from "./publishedRecord";
import type { Locale } from "./i18n";
import { formatName } from "./recordLabels";
import { editionId, recordPath } from "./recordPath";

type RecordHit = {
	kind: "Record";
	copies: RecordTerms[];
	songs?: readonly Song[];
	matchedSong?: Song;
};
type SiteHit = {
	kind:
		| "Page"
		| "Project"
		| "Artist"
		| "Release"
		| "Art"
		| "Profile"
		| "Photo"
		| "Post";
	tags?: string;
};
export type SearchHit = (RecordHit | SiteHit) & {
	name: string;
	href: string;
	detail?: string;
};

// One destination per release, but test each public copy independently.
export function collectionHits(
	rows: PublishedRecord[],
	locale: Locale = "en",
	songs?: SongIndex
): SearchHit[] {
	const records = new Map<string, SearchHit & RecordHit>();
	for (const r of rows) {
		const key = editionId(r);
		const existing = records.get(key);
		if (existing) {
			existing.copies.push(recordTerms(r));
			continue;
		}
		const list = songs?.get(key);
		records.set(key, {
			...(list && { songs: list }),
			kind: "Record",
			name: r.title,
			href: recordPath(r),
			detail: [
				r.artist,
				formatName(r.format, locale),
				r.year,
				r.catalogNumber,
				r.edition &&
					(locale === "et"
						? r.edition.count + " eksemplari"
						: r.edition.count + " copies")
			]
				.filter(Boolean)
				.join(" · "),
			copies: [recordTerms(r)]
		});
	}
	return [
		...artistCounts(rows).map(({ artist, count }) => ({
			kind: "Artist" as const,
			name: artist,
			detail:
				locale === "et"
					? count + (count === 1 ? " plaat" : " plaati")
					: count + " record" + (count === 1 ? "" : "s"),
			href: artistPath(artist)
		})),
		...records.values()
	];
}

export function searchHits(query: string, items: SearchHit[]) {
	const check = matcher(query);
	const checkRecord = indexedMatcher(query);
	const term = normalizeSearch(query);
	const score = (r: SearchHit) => {
		const name = normalizeSearch(
			r.kind === "Record" && r.matchedSong ? r.matchedSong[1] : r.name
		);
		if (name === term) return 0;
		if (name.startsWith(term)) return 1;
		return name.includes(term) ? 2 : 3;
	};
	const found: SearchHit[] = [];
	for (const item of items) {
		if (item.kind !== "Record") {
			if (check(item.name, item.kind, item.detail, item.tags))
				found.push(item);
			continue;
		}
		for (const copy of item.copies) {
			const match = checkRecord(item.name, copy, item.songs);
			if (!match) continue;
			found.push(
				match === true
					? item
					: {
							...item,
							matchedSong: match,
							href: songLink(item.href, match)
					  }
			);
			break;
		}
	}
	return found.sort((a, b) => score(a) - score(b));
}
