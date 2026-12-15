import { readFileSync } from "node:fs";
import { join } from "node:path";
import { create, type Font } from "fontkit";
import sharp, { type Sharp, type OverlayOptions } from "sharp";
import type {
	Finish,
	ModelSpec,
	ModelTextures,
	PrintItem
} from "./tabletopTypes";

type Prints = Partial<Record<string, Buffer>>;
const size = 1200;
const hex = (s?: string): s is string => !!s && /^#[0-9a-f]{6}$/i.test(s);
const rgb = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const svg = (w: number, h: number, body: string) =>
	Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`
	);

// Only re-encoded pixels enter a model. Restrict the decoder before asking
// for metadata, then bound both axes independently (including long spines).
async function scan(bytes: Buffer) {
	const png = bytes
		.subarray(0, 8)
		.equals(Buffer.from("89504e470d0a1a0a", "hex"));
	const webp =
		bytes.toString("latin1", 0, 4) === "RIFF" &&
		bytes.toString("latin1", 8, 12) === "WEBP";
	if ((!png && !webp) || bytes.length > 4_000_000)
		throw Error("Invalid print");
	const image = sharp(bytes, {
		limitInputPixels: 2048 * 2048,
		failOn: "warning"
	});
	const meta = await image.metadata();
	if (
		meta.format !== (png ? "png" : "webp") ||
		!meta.width ||
		!meta.height ||
		meta.width > 2048 ||
		meta.height > 2048 ||
		(meta.pages ?? 1) !== 1
	)
		throw Error("Invalid print dimensions");
	return { image, wide: meta.width > meta.height };
}

async function jpeg(image: Sharp, max = 1_300_000) {
	let bytes = await image
		.jpeg({ quality: 91, chromaSubsampling: "4:4:4" })
		.toBuffer();
	if (bytes.length > max)
		bytes = await sharp(bytes).jpeg({ quality: 80 }).toBuffer();
	if (bytes.length > max) throw Error("Texture exceeds model budget");
	return bytes;
}

// Rasterise only local font outlines. No OS font lookup, remote glyph loader
// or interpolation of catalogue strings into an XML document.
const fonts = new Map<string, Font>();
function font(subset: string) {
	let f = fonts.get(subset);
	if (!f) {
		const file = join(
			process.cwd(),
			"node_modules/@fontsource/inter/files",
			`inter-${subset}-600-normal.woff`
		);
		const face = create(readFileSync(file));
		if (!("glyphForCodePoint" in face)) throw Error("Expected Inter font");
		fonts.set(subset, face);
		f = face;
	}
	return f;
}
function line(
	value: string,
	x: number,
	y: number,
	em: number,
	limit: number,
	ink: string,
	center = false
) {
	const latin = font("latin");
	let width = 0,
		paths = "";
	for (const c of Array.from(
		value.normalize("NFC").trim().replace(/\s+/gu, " ")
	).slice(0, 96)) {
		const cp = c.codePointAt(0)!;
		let face = latin;
		if (!face.hasGlyphForCodePoint(cp)) {
			face = font(
				cp >= 0x400 && cp <= 0x52f
					? "cyrillic"
					: cp >= 0x370 && cp <= 0x3ff
					? "greek"
					: "latin-ext"
			);
		}
		const glyph = face.glyphForCodePoint(cp);
		paths += `<path transform="translate(${width} 0)" d="${glyph.path.toSVG()}"/>`;
		width += glyph.advanceWidth;
	}
	const scale = em / latin.unitsPerEm;
	const sx = Math.min(scale, limit / Math.max(1, width));
	return `<g fill="${ink}" transform="translate(${
		center ? x - (width * sx) / 2 : x
	} ${y}) scale(${sx} ${-scale})">${paths}</g>`;
}

// Same copy seed and stationery as Plinth public-collection.js / pressings.js.
const stock = [
	"ece0c4 252b35 af4930",
	"1a354e fff2d6 ea984d",
	"932b21 fff4dc e09d5d",
	"e3bb63 261f24 a53e29",
	"164339 fbf0d7 bcd28a",
	"c8d3c4 152a28 2a746a",
	"ded1c3 3d2134 ae4c54",
	"4c2b43 fbeace e89991",
	"302e2c fcf1d0 dc914c",
	"b3c9d7 15273c 2f618a",
	"743c2e fff5e0 d9b364",
	"dda077 271d1c 873627",
	"3c4830 fff2d5 dac578",
	"f1deb1 3a2a27 b35435",
	"52342f ffe6c9 dfa263",
	"c4c69e 232d27 57603b"
];
function paper(item: PrintItem) {
	let seed = 2166136261;
	for (const c of item.copyId)
		seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
	let [color, ink, accent] = stock[seed % stock.length]
		.split(" ")
		.map(s => "#" + s);
	if (hex(item.spineColor)) {
		color = item.spineColor;
		const [r, g, b] = rgb(color).map(
			v => ((v / 255 + 0.055) / 1.055) ** 2.4
		);
		accent = ink =
			0.2126 * r + 0.7152 * g + 0.0722 * b > 0.178
				? "#10100f"
				: "#fffef7";
	}
	return { seed, color, ink, accent };
}
function stationery(item: PrintItem, spine: boolean) {
	const { color, ink, accent, seed } = paper(item);
	const medium = item.format === "cd" ? "CD" : "VINYL";
	if (spine) {
		return sharp(
			svg(
				1200,
				64,
				`<rect width="1200" height="64" fill="${color}"/><rect width="118" height="64" fill="${ink}"/><rect x="118" width="10" height="64" fill="${accent}"/>` +
					line(medium, 59, 45, 34, 101, color, true) +
					line(
						item.artist + "   /   " + item.title,
						151,
						47,
						44,
						1024,
						ink
					)
			)
		).rotate(90);
	}
	const x = [930, 367, 600][(seed >>> 6) % 3];
	const ring = (r: number, fill: string) =>
		`<circle cx="${x}" cy="1334" r="${r}" fill="${fill}"/>`;
	const grooves = Array.from(
		{ length: 21 },
		(_, i) =>
			`<circle cx="${x}" cy="1334" r="${
				484 + i * 12
			}" stroke="${color}" stroke-width="4" fill="none"/>`
	).join("");
	return sharp(
		svg(
			1200,
			1200,
			`<rect width="1200" height="1200" fill="${color}"/><rect x="77" y="138" width="1046" height="4" fill="${ink}"/>` +
				line("PLINTH    /    SHELF LABEL", 77, 111, 34, 675, ink) +
				line(medium, 1035, 111, 35, 162, ink, true) +
				line(item.artist, 77, 344, 169, 1038, ink) +
				line(item.title, 77, 501, 121, 1038, ink) +
				ring(744, accent) +
				grooves +
				ring(454, color) +
				ring(424, ink) +
				ring(186, color)
		)
	);
}

// Match the room's 44 × 36 dominant-colour sample for generated paper.
// This sample is never used to assign a material to the pressing.
async function paperColour(bytes: Buffer) {
	const { image } = await scan(bytes);
	const pixels = await image
		.resize(44, 36, { fit: "fill" })
		.toColourspace("srgb")
		.ensureAlpha()
		.raw()
		.toBuffer();
	const bins = new Map<number, number[]>();
	for (let i = 0; i < pixels.length; i += 4) {
		if (pixels[i + 3] < 192) continue;
		const bin =
			(pixels[i] >> 5) * 64 +
			(pixels[i + 1] >> 5) * 8 +
			(pixels[i + 2] >> 5);
		const group = bins.get(bin) ?? [0, 0, 0, 0];
		for (let j = 0; j < 3; j++) group[j] += pixels[i + j];
		group[3]++;
		bins.set(bin, group);
	}
	const top = [...bins.values()].sort((a, b) => b[3] - a[3])[0];
	return (
		top &&
		"#" +
			top
				.slice(0, 3)
				.map(n =>
					Math.round(n / top[3])
						.toString(16)
						.padStart(2, "0")
				)
				.join("")
	);
}

async function jacket(
	spec: ModelSpec,
	item: PrintItem,
	prints: Prints
): Promise<ModelTextures> {
	const swatch = prints.spine ?? prints.front;
	if (swatch && !hex(item.spineColor))
		item = { ...item, spineColor: await paperColour(swatch) };
	const { color } = paper(item);
	async function cover(role: "front" | "back") {
		if (!prints[role]) {
			if (role === "front") return jpeg(stationery(item, false));
			// Leave the unscanned reverse blank, as on the public shelf.
			return jpeg(
				sharp({
					create: {
						width: 64,
						height: 64,
						channels: 3,
						background: color
					}
				})
			);
		}
		const jewel = ["jewel", "slim", "double"].includes(spec.kind);
		const aspect =
			jewel && role === "front" ? 1 : spec.widthMm / spec.heightMm;
		const w = Math.max(1, Math.round(size * Math.min(1, aspect)));
		const h = Math.max(1, Math.round(size * Math.min(1, 1 / aspect)));
		const { image } = await scan(prints[role]);
		return jpeg(
			image
				.flatten({ background: color })
				.resize(w, h, { fit: "contain", background: color })
		);
	}
	async function spine() {
		if (!prints.spine) return jpeg(stationery(item, true), 200000);
		const { image, wide } = await scan(prints.spine);
		if (wide) image.rotate(90);
		return jpeg(
			image
				.flatten({ background: color })
				.resize(72, size, { fit: "fill" }),
			200000
		);
	}
	const [front, back, edge] = await Promise.all([
		cover("front"),
		cover("back"),
		spine()
	]);
	return { front, back, spine: edge };
}

// Keep the seed, noise field and fleck paths in step with Plinth
// pressing-finish.js. Both faces come from the same 896 px master.
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => t * t * (3 - 2 * t);
function copySeed(item: PrintItem) {
	let seed = 21387;
	for (const ch of item.copyId + "/" + item.medium)
		seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
	return seed;
}
function generator(seed: number) {
	return () =>
		(seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
// Pigment flowing out from a biscuit is stretched and folded by the press.
// Warp the coordinates of the veins, not the finished artwork or the label.
function flow(random: () => number) {
	const lut = Float32Array.from({ length: 65536 }, () => random() * 2 - 1);
	function n(x: number, y: number) {
		const a = Math.floor(x),
			b = Math.floor(y),
			u = ease(x - a),
			v = ease(y - b);
		const i = (a + 256 * b) & 65535;
		return (
			(lut[i] * (1 - u) + lut[(i + 1) & 65535] * u) * (1 - v) +
			(lut[(i + 256) & 65535] * (1 - u) + lut[(i + 257) & 65535] * u) * v
		);
	}
	return (x: number, y: number) => {
		const a = x * 2.35,
			b = y * 2.35;
		const dx =
			n(a, b) + 0.27 * n(a * 2.6, b * 2.6) + 0.074 * n(14 * a, 14 * b);
		const dy =
			n(b + 116, a) + 0.26 * n(b * 3, a * 3) + 0.052 * n(15 * b, 15 * a);
		const p = a + 0.61 * dx,
			q = b + 0.7 * dy;
		const stream =
			n(p, q) +
			0.35 * n(2.4 * p, 2.4 * q) +
			0.103 * n(6 * p, 6 * q) +
			0.042 * n(19 * p, 19 * q);
		const w = stream * 12 + 1.6 * n(4 * p, 4 * q);
		const streak = Math.abs(Math.sin(w));
		return clamp(
			0.08 +
				0.74 * ease(clamp(0.48 + 0.99 * stream)) +
				0.16 * Math.cos(w) +
				0.21 * (1 - streak) ** 6 +
				0.09 * Math.sin(w * 4.4) +
				0.065 * n(65 * p, 65 * q)
		);
	};
}

function pigment(item: PrintItem, v: Finish) {
	const rand = generator(copySeed(item)),
		n = 896;
	if (v.finish === "marble") {
		const fill = flow(rand),
			base = rgb(v.base),
			accent = rgb(v.accent);
		const pixels = new Uint8ClampedArray(n * n * 3);
		for (let y = 0, i = 0; y < n; y++)
			for (let x = 0; x < n; x++) {
				const t = fill((x * 2) / n - 1, (y * 2) / n - 1),
					grain = (rand() - 0.5) * 5;
				for (let k = 0; k < 3; k++)
					pixels[i++] = base[k] + (accent[k] - base[k]) * t + grain;
			}
		return sharp(Buffer.from(pixels.buffer), {
			raw: { width: n, height: n, channels: 3 }
		});
	}
	let paths = "";
	if (v.finish === "splatter") {
		const tau = Math.PI * 2;
		const clusters = Array.from({ length: 23 }, () => rand() * tau);
		for (let i = 0; i < 620; i++) {
			const a =
				i < 460
					? clusters[i % clusters.length] + (rand() - 0.5) * 0.24
					: rand() * tau;
			const r = 130 + rand() * 380,
				length =
					i < 42 ? 35 + rand() ** 2 * 207 : 1.9 + rand() ** 4 * 42;
			const w = (0.6 + rand() ** 2 * 5.7) * (i < 42 ? 2.45 : 1);
			const transform = `rotate(${
				(a * 360) / tau
			}) translate(${r} 0) rotate(${
				((rand() - 0.5) * 0.17 * 360) / tau
			}) scale(${length} ${w})`;
			const alpha = 0.52 + 0.48 * rand();
			let d = "M-.7 0";
			for (let j = 1; j <= 9; j++)
				d += `L${j * 0.1 - 0.7} ${
					Math.sin(j * 0.31) * (0.44 + 0.6 * rand())
				}`;
			d += "Q.49 0 .2 -.44";
			for (let j = 8; j >= 1; j--)
				d += `L${j * 0.1 - 0.7} ${
					-Math.sin(j * 0.31) * (0.34 + 0.68 * rand())
				}`;
			paths += `<path opacity="${alpha}" transform="${transform}" d="${d}Z"/>`;
		}
	}
	return sharp(
		svg(
			n,
			n,
			`<rect width="${n}" height="${n}" fill="${v.base}"/>
    <g transform="translate(448 448) scale(.896)" fill="${v.accent}">${paths}</g>`
		)
	);
}

// Lead-in, quiet bands, lead-out and pressing ring. Leave the label clear.
function grooves(seed: number, reverse: boolean) {
	let body = "";
	const ring = (r: number, ink: string, opacity: number, width: number) => {
		body += `<circle cx="600" cy="600" r="${r}" stroke="${ink}" stroke-opacity="${opacity}" stroke-width="${width}"/>`;
	};
	const rand = generator(127 + seed + (reverse ? 615 : 0));
	const ends =
		(seed + Number(reverse)) % 2
			? [520, 445, 389, 314, 248]
			: [513, 461, 388, 334, 281, 248];
	ring(595, "#261528", 0.54, 5);
	ring(590, "white", 0.4, 1.8);
	let edge = 579;
	for (const end of ends) {
		for (let r = end + 0.4; r < edge; r += 1.55 + rand() * 0.78) {
			ring(r, "#010103", 0.06 + rand() * 0.1, 1.25);
			ring(r + 0.78, "#b4b8c5", 0.035 + rand() * 0.04, 0.69);
		}
		ring(end, "#010103", 0.47, 2.2);
		ring(end - 1.6, "#787984", 0.47, 0.9);
		ring(end - 3.5, "#040304", 0.47, 1.6);
		ring(end - 5, "#35383f", 0.47, 1.1);
		edge = end - 6;
	}
	ring(212, "#54555d", 0.6, 1.15);
	ring(201, "#060607", 0.5, 4);
	return svg(size, size, `<g fill="none">${body}</g>`);
}

function label(item: PrintItem, side: string, n: number) {
	const { color, ink, accent } = paper(item);
	return sharp(
		svg(
			n,
			n,
			`<g transform="scale(${n / 396})">
    <rect width="396" height="396" fill="${color}"/>
    <g fill="none" stroke="${ink}" stroke-width="1.5">
      <circle cx="198" cy="198" r="189"/><circle cx="198" cy="198" r="169"/>
    </g><rect x="71" y="146" width="254" height="5" fill="${accent}"/>
    ${line("PLINTH    /    SHELF LABEL", 198, 67, 13, 170, ink, true)}
    ${line(item.artist, 198, 124, 37, 249, ink, true)}
    ${line(side, 316, 208, 26, 40, ink, true)}
    ${line(item.title, 198, 280, 32, 260, ink, true)}</g>`
		)
	);
}

async function record(
	spec: ModelSpec,
	item: PrintItem,
	prints: Prints
): Promise<ModelTextures> {
	const second = item.medium === 2;
	const sides = second ? ["C", "D"] : ["A", "B"];
	if (!sides.includes(item.side) || item.format !== "vinyl")
		throw Error("Inconsistent LP side");
	const source = second ? prints.disc2 : prints.disc;
	const scanImage = source ? (await scan(source)).image : undefined;
	const finish = second ? item.vinyl2 : item.vinyl;
	const discColor =
		!second && !source && hex(item.discColor) ? item.discColor : undefined;
	if (finish && (!hex(finish.base) || !hex(finish.accent)))
		throw Error("Invalid finish colours");
	const base = finish?.base ?? discColor ?? "#151518";
	const wax = finish
		? pigment(item, finish)
		: sharp({
				create: {
					width: size,
					height: size,
					channels: 3,
					background: base
				}
		  });
	const n = Math.round((size * 100) / spec.widthMm);
	if (!Number.isFinite(n) || n < 1 || n >= size)
		throw Error("Invalid record diameter");
	const offset = Math.floor((size - n) / 2);
	const mask = svg(
		n,
		n,
		`<circle cx="${n / 2}" cy="${n / 2}" r="${n / 2}" fill="white"/>`
	);
	const seed = paper(item).seed;
	async function face(reverse: boolean) {
		const side = sides[Number(reverse)],
			approved = prints["label" + side];
		// The full scan belongs to A (or C) alone. A side label takes
		// precedence even when that scan supplies the rest of the face.
		const full = !reverse && !finish && scanImage;
		const image = full
			? full.clone().flatten({ background: base })
			: wax.clone().flop(reverse);
		const overlays: OverlayOptions[] = full
			? []
			: [{ input: grooves(seed, reverse) }];
		if (approved || !full) {
			let paperImage: Sharp;
			if (approved)
				paperImage = (await scan(approved)).image.flatten({
					background: paper(item).color
				});
			else if (!reverse && scanImage)
				paperImage = scanImage
					.clone()
					.flatten({ background: base })
					.resize(size, size, { fit: "fill" })
					.extract({
						left: offset,
						top: offset,
						width: n,
						height: n
					});
			else paperImage = label(item, side, n);
			if (approved) paperImage.resize(n, n, { fit: "fill" });
			const input = await paperImage
				.ensureAlpha()
				.composite([{ input: mask, blend: "dest-in" }])
				.png()
				.toBuffer();
			overlays.push({ input, top: offset, left: offset });
		}
		return jpeg(
			image.resize(size, size, { fit: "fill" }).composite(overlays)
		);
	}
	const [a, b, spine] = await Promise.all([
		face(false),
		face(true),
		jpeg(
			sharp({
				create: { width: 8, height: 8, channels: 3, background: base }
			})
		)
	]);
	const flip = item.side === sides[1];
	return {
		front: flip ? b : a,
		back: flip ? a : b,
		spine,
		opacity: 1 - 0.0074 * (finish?.translucency ?? 0)
	};
}

export async function buildTextures(
	spec: ModelSpec,
	item: PrintItem,
	prints: Prints
): Promise<ModelTextures> {
	return spec.kind === "lp"
		? record(spec, item, prints)
		: jacket(spec, item, prints);
}
