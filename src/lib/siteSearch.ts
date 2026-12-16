import {
	artistCounts,
	pressingKeywords,
	artistPath,
	matcher,
	normalizeSearch
} from "./catalogue";
import type { PublishedRecord } from "./publishedRecord";
import { formatNames, recordPath } from "./recordPath";

export interface SearchHit {
	kind:
		| "Page"
		| "Project"
		| "Artist"
		| "Release"
		| "Record"
		| "Art"
		| "Profile"
		| "Photo"
		| "Post"
		| "Poem";
	name: string;
	href: string;
	detail?: string;
	tags?: string;
}

// Construct the response from public display fields only. Never return the full feed.
export function collectionHits(rows: PublishedRecord[]): SearchHit[] {
	const records = new Map(rows.map(row => [row.id, row]));
	return [
		...artistCounts(rows).map(({ artist, count }) => ({
			kind: "Artist" as const,
			name: artist,
			detail: count + " record" + (count === 1 ? "" : "s"),
			href: artistPath(artist)
		})),
		...Array.from(records.values(), r => ({
			kind: "Record" as const,
			name: r.title,
			href: recordPath(r.id),
			detail: [r.artist, formatNames[r.format], r.year, r.catalogNumber]
				.filter(Boolean)
				.join(" · "),
			tags: [
				r.country,
				r.color,
				r.packaging,
				r.label,
				pressingKeywords(r.description)
			]
				.filter(Boolean)
				.join(" ")
		}))
	];
}

export function searchHits(query: string, items: SearchHit[]) {
	const check = matcher(query);
	const term = normalizeSearch(query);
	const score = (r: SearchHit) => {
		const name = normalizeSearch(r.name);
		if (name === term) return 0;
		if (name.startsWith(term)) return 1;
		return name.includes(term) ? 2 : 3;
	};
	return items
		.filter(item => check(item.name, item.kind, item.detail, item.tags))
		.sort((a, b) => score(a) - score(b));
}
