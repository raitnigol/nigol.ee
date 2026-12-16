import type { ShelfRecord } from "./shelfRecord";
import { formatNames } from "./recordPath";

export const formats = ["all", "vinyl", "cd", "mixed"] as const;
export type Format = (typeof formats)[number];
export const sorts = ["shelf", "artist", "title", "new", "old"] as const;
export type Sort = (typeof sorts)[number];
export type ShelfFilters = {
	format: Format;
	query: string;
	sort: Sort;
	view: "grid" | "list";
};

export function readFilters(params: URLSearchParams): ShelfFilters {
	return {
		format: formats.find(f => f === params.get("format")) ?? "all",
		query: (params.get("q") ?? "").slice(0, 160),
		sort: sorts.find(s => s === params.get("sort")) ?? "shelf",
		view: params.get("view") === "list" ? "list" : "grid"
	};
}

export function setFilters(params: URLSearchParams, filters: ShelfFilters) {
	const { format, query, sort, view } = filters;
	const fields = {
		q: query,
		format: format === "all" ? "" : format,
		sort: sort === "shelf" ? "" : sort,
		view: view === "grid" ? "" : view
	};
	for (const [key, value] of Object.entries(fields)) {
		if (value) params.set(key, value);
		else params.delete(key);
	}
}

export function shelfPath(filters: ShelfFilters) {
	const params = new URLSearchParams();
	setFilters(params, filters);
	return (
		"/physical-media" +
		(params.size ? "?" + params.toString() : "") +
		"#collection"
	);
}

// Anchor by record index so crossing a grid breakpoint keeps that record
// in the new three-row window, even on a short final page.
export function shelfPage(total: number, columns: number, anchor: number) {
	const size = columns * 3;
	const pages = Math.ceil(total / size);
	const index = Math.max(0, Math.min(Math.floor(anchor / size), pages - 1));
	const start = index * size;
	return {
		size,
		pages,
		page: index + 1,
		start,
		end: Math.min(start + size, total)
	};
}

export function normalizeSearch(text: string) {
	return text
		.toLowerCase()
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.replaceAll("$", "s")
		.replaceAll("ø", "o")
		.replaceAll("¥", "y")
		.replace(/[^\p{L}\p{N}]+/gu, "");
}

// Only expand claims made in public edition notes. A label like "Unsigned"
// or a name containing "signed" should never mark a pressing as autographed.
export function pressingKeywords(description: string) {
	const signed =
		/\b(?:signed|autograph(?:s|ed)?)\b/i.test(description) &&
		!/\b(?:not|never|no)\s+(?:signed|autograph(?:s|ed)?)\b/i.test(
			description
		);
	const rsd = /\b(?:record store day|rsd)\b/i.test(description);
	return [
		signed && "signed autograph autographed",
		rsd && "rsd record store day"
	]
		.filter(Boolean)
		.join(" ");
}

// Keep field boundaries so searching "Nas" doesn't match across unrelated fields.
function searchText(...fields: (string | null | undefined)[]) {
	return fields
		.map(field => normalizeSearch(field ?? ""))
		.filter(Boolean)
		.join(" ");
}

export interface RecordTerms {
	text: string;
	signed: boolean;
}

// Both searches use this allowlist. Only the public pressing note can confirm a signature.
export function recordTerms(r: ShelfRecord): RecordTerms {
	const keywords = pressingKeywords(r.description);
	return {
		text: searchText(
			r.title,
			r.artist,
			r.year,
			r.label,
			r.catalogNumber,
			r.country,
			r.packaging,
			r.color,
			r.editionDate,
			formatNames[r.format],
			r.description,
			keywords
		),
		signed: keywords.includes("signed")
	};
}

export function indexedMatcher(query: string) {
	const input = query.trim().normalize("NFKC");
	const tokens = input.split(/\s+/);
	// A symbol-only title is a literal, even in an artist query like "XXXTENTACION ?".
	// Keep ordinary separators in "A & B" and "Artist - Album" optional.
	const literal = /[\p{L}\p{N}]/u.test(input)
		? tokens.find(token => /^[?!]+$/.test(token))
		: input;
	const words = tokens.map(normalizeSearch).filter(Boolean);
	const signing = words.some(word =>
		["signed", "autographed", "autograph"].includes(word)
	);
	return (name: string, terms: RecordTerms) => {
		if (literal && name.trim().normalize("NFKC") !== literal) return false;
		if (signing && !terms.signed) return false;
		return words.every(word => terms.text.includes(word));
	};
}

export function matcher(query: string) {
	const matches = indexedMatcher(query);
	return (name: string, ...fields: (string | null | undefined)[]) =>
		matches(name, { text: searchText(name, ...fields), signed: false });
}

const collator = new Intl.Collator("en", {
	sensitivity: "base",
	numeric: true
});

export function filterRecords(
	records: ShelfRecord[],
	format: Format,
	query: string,
	sort: Sort
) {
	const match = indexedMatcher(query);
	const matches = records.filter(
		r =>
			(format === "all" || r.format === format) &&
			(!query.trim() || match(r.title, recordTerms(r)))
	);
	if (sort === "artist" || sort === "title")
		matches.sort(
			(a, b) =>
				collator.compare(a[sort], b[sort]) ||
				collator.compare(a.title, b.title)
		);
	if (sort === "new" || sort === "old")
		matches.sort((a, b) => {
			const aYear = Number(a.year),
				bYear = Number(b.year);
			if (!aYear || !bYear)
				return Number(Boolean(bYear)) - Number(Boolean(aYear));
			return sort === "new" ? bYear - aYear : aYear - bYear;
		});
	return matches;
}

export function artistPath(artist: string) {
	return "/records/artists/" + encodeURIComponent(artist);
}

export function artistCounts(records: Pick<ShelfRecord, "artist">[]) {
	const counts = new Map<string, number>();
	for (const { artist } of records)
		counts.set(artist, (counts.get(artist) ?? 0) + 1);
	return Array.from(counts, ([artist, count]) => ({ artist, count })).sort(
		(a, b) => collator.compare(a.artist, b.artist)
	);
}

export const editionTitle = (name: string) =>
	name
		.normalize("NFC")
		.trim()
		.replace(/\s+/g, " ")
		.replaceAll("’", "'")
		.toLowerCase();

// Use deliberately stricter matching than free text. Alternate case and curly
// apostrophes describe the same title, but a deluxe edition keeps its subtitle.
export function editions<
	T extends Pick<ShelfRecord, "artist" | "title" | "id">
>(records: T[], work: T) {
	const key = editionTitle(work.title);
	// The selected copy belongs in the first visible column, even on a phone.
	const versions = new Map([[work.id, work]]);
	for (const item of records) {
		if (
			item.artist === work.artist &&
			!versions.has(item.id) &&
			editionTitle(item.title) === key
		)
			versions.set(item.id, item);
	}
	return Array.from(versions.values());
}
