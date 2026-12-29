import slugs from "../data/recordSlugs.json";
import type { PublishedRecord } from "./publishedRecord";

export const formatNames = { cd: "CD", vinyl: "Vinyl", mixed: "Mixed set" };

type Release = Pick<
	PublishedRecord,
	"id" | "artist" | "title" | "format" | "edition"
>;
const registered = new Map(Object.entries(slugs));
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

// New editions can be published between builds. Keep the entire public
// identity in a compact suffix until a permanent short name is assigned.
function suffix(id: string) {
	return "~" + BigInt("0x" + id.replaceAll("-", "")).toString(36);
}

export function editionId(row: Pick<Release, "id" | "edition">) {
	return row.edition?.id ?? row.id;
}

// Prefer a permanent public name, then a readable legacy ID. A reorder
// of the physical shelf must never change which URL is canonical.
export function preferredRelease(a: Release, b: Release) {
	const priority = (id: string) =>
		registered.has(id) ? 0 : uuid.test(id) ? 2 : 1;
	return priority(a.id) - priority(b.id) || a.id.localeCompare(b.id, "en");
}

export function recordSlug(release: Release | string) {
	if (typeof release !== "string" && release.edition)
		return release.edition.slug;
	const id = typeof release === "string" ? release : release.id;
	const fixed = registered.get(id);
	if (fixed) return fixed;
	if (typeof release === "string" || !uuid.test(id)) return id;
	const text = [release.artist, release.title]
		.join(" ")
		.normalize("NFKD")
		.toLowerCase()
		.replace(/\p{M}/gu, "")
		.replaceAll("$", "s")
		.replaceAll("ø", "o")
		.replace(/['’]/g, "")
		.replace(/[^a-z0-9]+/g, "-")
		.slice(0, 68)
		.replace(/^-|-$/g, "");
	return [text, release.format].filter(Boolean).join("-") + suffix(id);
}

export function recordPath(release: Release | string) {
	return "/records/" + encodeURIComponent(recordSlug(release));
}

// Resolve only published releases. A title edit or a newly assigned short
// name must leave a previously shared, suffixed URL usable.
export function findRelease<T extends Release>(records: T[], segment: string) {
	const key = segment.match(/~[a-z0-9]{1,25}$/)?.[0];
	const match = records.find(
		r =>
			r.id === segment ||
			registered.get(r.id) === segment ||
			(key && uuid.test(r.id) && suffix(r.id) === key)
	);
	if (!match?.edition || match.id === match.edition.id) return match;
	return records.find(r => r.id === match.edition?.id);
}
