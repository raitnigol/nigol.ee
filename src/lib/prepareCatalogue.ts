import { editionTitle } from "./catalogue";
import { preferredRelease, recordSlug } from "./recordPath";
import type { PublishedRecord } from "./publishedRecord";
import identifiers from "../../data/generated/releaseBarcodes.json";

const barcodes = new Map(Object.entries(identifiers));
// Formats and packaging taken from these specific Discogs release notes.
const packaging = new Map([
	["11920560", "Jewel Case"],
	["18879379", "Printed inner sleeves"],
	["24029675", "Paper sleeve"],
	["30452327", "Poly sleeve with a 10″ insert"],
	["30424631", "White anti-static inner sleeve"]
]);

// A master, a matching barcode or a digital album cannot identify a pressing.
// Even exact references can be candidates while a copy is awaiting inspection.
function confirmedRelease(row: PublishedRecord) {
	if (!row.editionConfirmed || row.metadataKind === "digital") return;
	const ids = new Set<string>();
	for (const source of row.references) {
		if (source.provider !== "discogs") continue;
		const match =
			/^https:\/\/(?:www\.)?discogs\.com\/release\/([1-9]\d*)(?:[-/?#]|$)/.exec(
				source.url
			);
		if (match) ids.add(match[1]);
	}
	if (ids.size === 1) return [...ids][0];
}

// Keep every physical copy and every old permalink. Build a separate
// identity for edition-level pages, comparisons, search and statistics.
export function prepareCatalogue(source: PublishedRecord[]): PublishedRecord[] {
	const groups = new Map<string, PublishedRecord[]>();
	const rows = source.map(row => {
		const release = confirmedRelease(row);
		const item: PublishedRecord = { ...row };
		delete item.edition;
		delete item.barcode;
		if (release) {
			const barcode = barcodes.get(release);
			if (barcode) item.barcode = barcode;
			item.packaging ??= packaging.get(release) ?? null;
		}
		// https://www.hanfkung.com/ lists 26 tracks on the anniversary 2LP.
		// This is album information, not a verification of the owned pressing.
		if (
			item.id === "c62ad050-1147-46f9-85e2-db11fc31ffe3" &&
			item.artist === "Hanf Kung" &&
			item.title === "Kuu Poest Balti Jaamani" &&
			item.format === "vinyl" &&
			item.mediaCount === 2 &&
			item.description === "2025 tenth-anniversary double vinyl edition."
		)
			item.tracks ??= 26;
		const key = release
			? JSON.stringify([
					"discogs",
					release,
					row.format,
					row.artist,
					editionTitle(row.title)
			  ])
			: JSON.stringify(["record", row.id]);
		const group = groups.get(key) ?? [];
		group.push(item);
		groups.set(key, group);
		return item;
	});
	for (const group of groups.values()) {
		if (group.length < 2) continue;
		const primary = [...group].sort(preferredRelease)[0];
		const slug = recordSlug(primary);
		group.forEach((row, i) => {
			row.edition = {
				id: primary.id,
				slug,
				number: i + 1,
				count: group.length
			};
		});
	}
	return rows;
}
