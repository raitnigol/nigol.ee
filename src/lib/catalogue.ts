import { readTone, type Tone } from "./coverColours";
import type { Song, SongIndex } from "./trackSearch";
import type { ShelfRecord } from "./shelfRecord";
import { editionId, formatNames } from "./recordPath";
import { recordDescription, recordValue } from "./recordLabels";

export const formats = ["all", "vinyl", "cd", "mixed"] as const;
export type Format = (typeof formats)[number];
export const sorts = ["shelf", "artist", "title", "new", "old"] as const;
export type Sort = (typeof sorts)[number];
export type ShelfFilters = {
	format: Format;
	query: string;
	sort: Sort;
	view: "grid" | "list" | "wall";
	colour?: Tone;
};

export const queryLimit = 160;

export function readFilters(params: URLSearchParams): ShelfFilters {
	const view = params.get("view");
	const colour = view === "wall" ? readTone(params.get("colour")) : undefined;
	const query = (params.get("q") ?? "").slice(0, queryLimit);
	return {
		format: parseRecordQuery(query).format
			? "all"
			: formats.find(f => f === params.get("format")) ?? "all",
		query,
		sort: sorts.find(s => s === params.get("sort")) ?? "shelf",
		view: view === "list" || view === "wall" ? view : "grid",
		...(colour && { colour })
	};
}

export function setFilters(params: URLSearchParams, filters: ShelfFilters) {
	const { format, query, sort, view } = filters;
	const fields = {
		q: query,
		format: format === "all" ? "" : format,
		sort: sort === "shelf" ? "" : sort,
		view: view === "grid" ? "" : view,
		colour: view === "wall" ? filters.colour ?? "" : ""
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

// Keep either language editable when an existing shelf link switches language.
// A complete field replaces a previous choice, just like the visible controls.
const formatTokens = new Map<string, ShelfRecord["format"]>([
	["vinyl", "vinyl"],
	["vinüül", "vinyl"],
	["vinüülplaat", "vinyl"],
	["cd", "cd"],
	["mixed", "mixed"],
	["komplekt", "mixed"]
]);

function field(token: string) {
	const term = token.normalize("NFKC").toLowerCase();
	const format = /^(?:format|formaat):(.+)$/.exec(term);
	if (format) {
		const value = formatTokens.get(format[1]);
		if (value) return { key: "format" as const, value };
	}
	if (term === "unverified" || term === "kontrollimata")
		return { key: "unverified" as const, value: true };
	const year = /^(?:year|aasta):(\d{4})$/.exec(term);
	if (year) return { key: "year" as const, value: year[1] };
	if (
		[
			"signed",
			"autographed",
			"autograph",
			"autogramm",
			"autogrammiga",
			"signeeritud"
		].includes(normalizeSearch(term))
	)
		return { key: "signed" as const, value: true };
}

export function parseRecordQuery(query: string) {
	const words: string[] = [];
	let format: Format | undefined;
	let year: string | undefined;
	let signed = false;
	let unverified = false;
	for (const token of query.match(/\S+/g) ?? []) {
		const part = field(token);
		if (!part) words.push(token);
		else if (part.key === "format") format = part.value;
		else if (part.key === "year") year = part.value;
		else if (part.key === "unverified") unverified = true;
		else signed = true;
	}
	return { format, year, signed, words, ...(unverified && { unverified }) };
}

export function editRecordQuery(
	query: string,
	key: "format" | "year" | "signed",
	replacement = ""
) {
	const rest = query
		.split(/\s+/)
		.filter(token => token && field(token)?.key !== key);
	return [...rest, replacement].filter(Boolean).join(" ");
}

export interface RecordTerms {
	format?: ShelfRecord["format"];
	year?: ShelfRecord["year"];
	text: string;
	signed: boolean;
	unverified?: boolean;
}

// Both searches use this allowlist. Only the public pressing note can confirm a signature.
export function recordTerms(r: ShelfRecord): RecordTerms {
	const keywords = pressingKeywords(r.description);
	const description = recordDescription(r.description, "et");
	const translated = [r.country, r.packaging, r.color].flatMap(value => {
		const label = recordValue(value, "et");
		return label === value ? [] : [label];
	});
	return {
		format: r.format,
		year: r.year,
		text: searchText(
			r.title,
			r.artist,
			r.year,
			r.label,
			r.catalogNumber,
			r.barcode,
			r.country,
			r.packaging,
			r.color,
			r.editionDate,
			formatNames[r.format],
			r.format === "vinyl"
				? "vinüülplaat"
				: r.format === "mixed"
				? "komplekt"
				: "",
			r.description,
			...translated,
			description === r.description ? "" : description,
			keywords
		),
		signed: keywords.includes("signed"),
		...(!r.editionConfirmed && { unverified: true })
	};
}

export function indexedMatcher(query: string) {
	const {
		format,
		year,
		signed,
		unverified,
		words: free
	} = parseRecordQuery(query);
	const input = free.join(" ").normalize("NFKC");
	const tokens = input.split(/\s+/);
	// A symbol-only title is a literal, even in an artist query like "XXXTENTACION ?".
	// Keep ordinary separators in "A & B" and "Artist - Album" optional.
	const literal = /[\p{L}\p{N}]/u.test(input)
		? tokens.find(token => /^[?!]+$/.test(token))
		: input;
	const words = tokens.map(normalizeSearch).filter(Boolean);
	const phrase = words.join("");
	return (
		name: string,
		terms: RecordTerms,
		songs?: readonly Song[]
	): boolean | Song => {
		if (format && terms.format !== format) return false;
		if (year && terms.year !== year) return false;
		if (signed && !terms.signed) return false;
		if (unverified && !terms.unverified) return false;
		const missing = words.filter(word => !terms.text.includes(word));
		const recordMatch =
			!missing.length &&
			(!literal || name.trim().normalize("NFKC") === literal);
		// The album title keeps its normal link. An exact song title should
		// still open the tracklist when it's also in a pressing note.
		if (
			!songs ||
			!phrase ||
			(recordMatch && normalizeSearch(name) === phrase)
		)
			return recordMatch;
		const fragment = missing.join("");
		let best: Song | false = false;
		let rank = 0;
		for (const song of songs) {
			if (
				literal &&
				!song[1].normalize("NFKC").split(/\s+/).includes(literal)
			)
				continue;
			const title = normalizeSearch(song[1]);
			if (title === phrase) return song;
			// All remaining words must match a single song on this copy.
			if (!missing.length || !missing.every(word => title.includes(word)))
				continue;
			const score = title.includes(phrase)
				? 4
				: title === fragment
				? 3
				: title.includes(fragment)
				? 2
				: 1;
			if (score > rank) {
				best = song;
				rank = score;
			}
		}
		return best || recordMatch;
	};
}

export function matcher(query: string) {
	const matches = indexedMatcher(query);
	return (name: string, ...fields: (string | null | undefined)[]) =>
		Boolean(
			matches(name, { text: searchText(name, ...fields), signed: false })
		);
}

const collator = new Intl.Collator("en", {
	sensitivity: "base",
	numeric: true
});

export function filterRecords(
	records: ShelfRecord[],
	format: Format,
	query: string,
	sort: Sort,
	songs?: SongIndex
) {
	const match = indexedMatcher(query);
	const matches: ShelfRecord[] = [];
	for (const r of records) {
		if (format !== "all" && r.format !== format) continue;
		const result =
			!query.trim() ||
			match(r.title, recordTerms(r), songs?.get(editionId(r)));
		if (result)
			matches.push(result === true ? r : { ...r, matchedSong: result });
	}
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
	T extends Pick<ShelfRecord, "artist" | "title" | "id" | "edition">
>(records: T[], work: T) {
	const key = editionTitle(work.title);
	// The selected copy belongs in the first visible column, even on a phone.
	const versions = new Map([[editionId(work), work]]);
	for (const item of records) {
		if (
			item.artist === work.artist &&
			!versions.has(editionId(item)) &&
			editionTitle(item.title) === key
		)
			versions.set(editionId(item), item);
	}
	return Array.from(versions.values());
}
