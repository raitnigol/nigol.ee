import type { PublishedRecord } from "./publishedRecord";

// A master, a matching barcode or a digital album cannot identify a pressing.
// Even exact references can be candidates while a copy is awaiting inspection.
export function confirmedRelease(row: PublishedRecord) {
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
