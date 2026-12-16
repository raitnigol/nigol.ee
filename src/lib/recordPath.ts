import slugs from "../data/recordSlugs.json";
import type { PublishedRecord } from "./publishedRecord";

export const formatNames = { cd: "CD", vinyl: "Vinyl", mixed: "Mixed set" };

type Release = Pick<PublishedRecord, "id" | "artist" | "title" | "format">;
const registered = new Map(Object.entries(slugs));
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

// New editions can be published between builds. Keep the entire public
// identity in a compact suffix until a permanent short name is assigned.
function suffix(id: string) {
	return "~" + BigInt("0x" + id.replaceAll("-", "")).toString(36);
}

export function recordSlug(release: Release | string) {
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
	return records.find(
		r =>
			r.id === segment ||
			registered.get(r.id) === segment ||
			(key && uuid.test(r.id) && suffix(r.id) === key)
	);
}
