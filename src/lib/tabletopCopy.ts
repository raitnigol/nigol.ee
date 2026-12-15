import { createHash } from "node:crypto";
import type { ModelSpec, PrintItem } from "./tabletopTypes";
import type { readPackageSnapshot } from "./publicPackaging";

type Snapshot = Awaited<ReturnType<typeof readPackageSnapshot>>;
// Keep these estimates aligned with Plinth dimensions(row, details). Each
// package is laid flat, with the printed front towards +Y and the spine at -X.
const sizes: Record<string, number[]> = {
	jewel: [125, 142, 10.4],
	slim: [125, 142, 5.2],
	double: [125, 142, 24],
	digipak: [125, 140, 7],
	single: [315, 315, 3.5],
	gatefold: [315, 315, 6]
};
const formats = {
	vinyl: ["single", "gatefold", "box"],
	cd: ["slim", "jewel", "double", "digipak", "box"]
};

export function tabletopCopy(snapshot: Snapshot, copyId: string, part: string) {
	const row = snapshot.items.find(r => r.copyId === copyId);
	if (!row || (row.format !== "vinyl" && row.format !== "cd")) return null;
	const { artist, title, format } = row;
	const pack = snapshot.packaging.items.find(p => p.copyId === copyId);
	const d = pack?.details;
	const kind = d && d.kind !== "auto" ? d.kind : row.package.kind;
	if (!formats[format].includes(kind)) return null;
	const twin = kind === "gatefold" && d?.discCount === 2;
	const parts = ["package"];
	if (format === "vinyl") parts.push("a", "b");
	if (twin) parts.push("c", "d");
	if (!parts.includes(part)) return null;
	const lp = part !== "package";
	const medium = part === "c" || part === "d" ? 2 : 1;
	const item: PrintItem = {
		artist,
		title,
		format,
		copyId,
		medium,
		side:
			part === "d" ? "D" : part === "c" ? "C" : part === "b" ? "B" : "A",
		spineColor: d?.spineColor ?? undefined,
		vinyl: d?.vinyl,
		vinyl2: twin ? d?.vinyl2 : undefined,
		discColor: d?.discColor ?? undefined
	};
	const [h, w, t] =
		kind !== "box"
			? sizes[kind]
			: format === "cd"
			? [130, 145, 34]
			: [318, 318, 29];
	const spec: ModelSpec = lp
		? { kind: "lp", widthMm: 301.6, heightMm: 301.6, thicknessMm: 1.7 }
		: {
				kind,
				widthMm: d?.depthMm ?? w,
				heightMm: d?.heightMm ?? h,
				thicknessMm: d?.thicknessMm ?? t
		  };
	const estimated =
		lp || d?.heightMm == null || d.depthMm == null || d.thicknessMm == null;
	const roles = !lp
		? ["front", "spine", "back"]
		: medium === 2
		? ["disc2", "labelC", "labelD"]
		: ["disc", "labelA", "labelB"];
	const surfaces = roles.flatMap(role => {
		const descriptor = pack?.surfaces[role];
		return descriptor ? [{ role, ...descriptor }] : [];
	});
	const notes: string[] = [];
	let finish: string | null = null;
	if (!row.editionConfirmed) notes.push("Edition unconfirmed");
	if (lp) {
		const resin = medium === 2 ? item.vinyl2 : item.vinyl;
		const scan = pack?.surfaces[roles[0]];
		const reverse = part === "b" || part === "d";
		finish = resin
			? {
					solid: "Solid",
					clear: "Clear",
					marble: "Marbled",
					splatter: "Splatter"
			  }[resin.finish]
			: scan
			? reverse
				? "Black · estimated"
				: "Disc scan"
			: medium === 1 && item.discColor
			? "Solid"
			: "Black · estimated";
		if (!pack?.surfaces["label" + item.side] && (reverse || !scan))
			notes.push("Generated side " + item.side + " label");
		if (resin?.translucency) notes.push("Translucency is approximate");
	} else {
		const generated = roles.filter(role => !pack?.surfaces[role]);
		if (generated.length)
			notes.push("Generated artwork · " + generated.join(", "));
	}
	// Every model URL names one pose of one public physical copy and the
	// exact approved print revisions it needs. Shelf reordering is irrelevant.
	const revision = createHash("sha256")
		.update(
			JSON.stringify([
				"tabletop-1",
				row.id,
				item,
				part,
				spec,
				estimated,
				parts,
				notes,
				finish,
				surfaces
			])
		)
		.digest("hex");
	const info = {
		copyId,
		part,
		artist,
		title,
		format,
		...spec,
		estimated,
		finish,
		notes,
		revision,
		parts
	};
	return { item, surfaces, spec, info };
}
