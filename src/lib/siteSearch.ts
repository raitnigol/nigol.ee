import {
	artistCounts,
	artistPath,
	indexedMatcher,
	matcher,
	normalizeSearch,
	recordTerms,
	type RecordTerms
} from "./catalogue";
import type { PublishedRecord } from "./publishedRecord";
import type { Locale } from "./i18n";
import { formatName } from "./recordLabels";
import { editionId, recordPath } from "./recordPath";

type RecordHit = { kind: "Record"; copies: RecordTerms[] };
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
	locale: Locale = "en"
): SearchHit[] {
	const records = new Map<string, SearchHit & RecordHit>();
	for (const r of rows) {
		const existing = records.get(editionId(r));
		if (existing) {
			existing.copies.push(recordTerms(r));
			continue;
		}
		records.set(editionId(r), {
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
		const name = normalizeSearch(r.name);
		if (name === term) return 0;
		if (name.startsWith(term)) return 1;
		return name.includes(term) ? 2 : 3;
	};
	return items
		.filter(item =>
			item.kind === "Record"
				? item.copies.some(copy => checkRecord(item.name, copy))
				: check(item.name, item.kind, item.detail, item.tags)
		)
		.sort((a, b) => score(a) - score(b));
}
