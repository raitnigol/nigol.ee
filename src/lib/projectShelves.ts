import { createHash } from "node:crypto";

type Format = "cd" | "vinyl" | "mixed";

function invalid(): never {
	throw new Error("Invalid published shelf data");
}

function identifier(value: unknown) {
	if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,256}$/.test(value))
		invalid();
	return value;
}

function text(value: unknown) {
	if (
		typeof value !== "string" ||
		value.length > 1000 ||
		!value.trim() ||
		/[\p{Cc}]/u.test(value)
	)
		invalid();
	return value.trim();
}

function optionalText(value: unknown) {
	return value == null || value === "" ? null : text(value);
}

// Unknown package types are visible in the list, never squeezed into a slot.
// For a missing package we use a labelled estimate for its format.
function dimensions(format: Format, packaging: string | null) {
	const label = packaging?.toLowerCase();
	const basis = "estimated";
	if (format === "cd" && label === "digipak")
		return {
			kind: "digipak",
			heightMm: 125,
			depthMm: 140,
			thicknessMm: 7,
			basis
		};
	if (format === "cd" && label && /^(?:double jewel(?: case)?|double cd(?: jewel case)?|2cd jewel case|double)$/.test(label))
		return {
			kind: "double",
			heightMm: 125,
			depthMm: 142,
			thicknessMm: 24,
			basis
		};
	// Use the single jewel estimate for standard Super Jewel Boxes. Keep the
	// original packaging label on the edition and leave other sizes unplaced.
	if (
		format === "cd" &&
		(!label || label === "super jewel box" || /^jewel(?: case)?$/.test(label))
	)
		return {
			kind: "jewel",
			heightMm: 125,
			depthMm: 142,
			thicknessMm: 10.4,
			basis
		};
	if (format === "vinyl") {
		if (label && /^gatefold(?: sleeve| jacket)?$/.test(label))
			return {
				kind: "gatefold",
				heightMm: 315,
				depthMm: 315,
				thicknessMm: 6,
				basis
			};
		if (!label || /^(?:single|standard)(?: sleeve| jacket)?$/.test(label))
			return {
				kind: "single",
				heightMm: 315,
				depthMm: 315,
				thicknessMm: 3.5,
				basis
			};
	}
	return { kind: "unknown", heightMm: 0, depthMm: 0, thicknessMm: 0, basis };
}

function item(row: Record<string, unknown>) {
	const { format } = row;
	if (format !== "cd" && format !== "vinyl" && format !== "mixed") invalid();
	if (
		row.editionConfirmed !== undefined &&
		typeof row.editionConfirmed !== "boolean"
	)
		invalid();
	const editionConfirmed = row.editionConfirmed === true;
	return {
		copyId: identifier(row.copyId),
		id: identifier(row.id),
		format,
		artist: text(row.artist),
		title: text(row.title),
		year: optionalText(row.year),
		catalogNumber: editionConfirmed
			? optionalText(row.catalogNumber)
			: null,
		editionConfirmed,
		package: dimensions(
			format,
			editionConfirmed ? optionalText(row.packaging) : null
		),
		front: { kind: "label" },
		spine: { kind: "label" },
		back: null
	};
}

// The fixed /api/collection feed filters in SQL and omits the flags. If any
// flags are present, honour only explicit eligible values. Discard these rows
// before validation, ordering or hashing so private edits cannot affect us.
function eligible(row: Record<string, unknown>) {
	return (
		(!("published" in row) ||
			row.published === true ||
			row.published === 1) &&
		(!("archived" in row) ||
			row.archived === false ||
			row.archived === 0) &&
		(!("status" in row) ||
			row.status === "owned" ||
			row.status === "loaned")
	);
}

export function projectShelves(raw: unknown) {
	if (!Array.isArray(raw)) invalid();
	const copies = new Set<string>();
	const links = new Set<string>();
	const sorted: { order: number; value: ReturnType<typeof item> }[] = [];
	for (const row of raw) {
		if (!row || typeof row !== "object" || Array.isArray(row)) invalid();
		if (!eligible(row)) continue;
		const value = item(row);
		// Record Room assigns one primary key and one unique permalink per
		// physical copy. A duplicate on either axis makes the snapshot unsafe.
		if (copies.has(value.copyId) || links.has(value.id)) invalid();
		copies.add(value.copyId);
		links.add(value.id);
		const order = row.sortOrder === undefined ? 0 : row.sortOrder;
		if (!Number.isSafeInteger(order)) invalid();
		sorted.push({ order, value });
	}

	// Match the record index, then resolve equal titles by stable public ID.
	sorted.sort(
		(a, b) =>
			a.order - b.order ||
			a.value.title.localeCompare(b.value.title) ||
			(a.value.id < b.value.id ? -1 : a.value.id > b.value.id ? 1 : 0)
	);
	const items = sorted.map(row => row.value);
	const revision = createHash("sha256")
		.update(JSON.stringify(items))
		.digest("hex");
	return { schemaVersion: 1, revision, items };
}
