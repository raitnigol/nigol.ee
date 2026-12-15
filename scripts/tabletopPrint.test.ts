import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { buildTextures } from "../src/lib/tabletopPrint";
import type { ModelSpec, PrintItem } from "../src/lib/tabletopTypes";

const item: PrintItem = {
	title: "Green & Gold",
	artist: "Nõlvaku",
	copyId: "copy-4",
	medium: 1,
	side: "A",
	format: "vinyl"
};
const lp: ModelSpec = {
	kind: "lp",
	widthMm: 301.6,
	heightMm: 301.6,
	thicknessMm: 1.7
};
const sleeve: ModelSpec = {
	kind: "single",
	widthMm: 315,
	heightMm: 315,
	thicknessMm: 3.5
};
const jewel: ModelSpec = {
	kind: "jewel",
	widthMm: 142,
	heightMm: 125,
	thicknessMm: 10.4
};
const red = "#ed1515",
	green = "#0ad914",
	blue = "#1313ea";
const solid = (background: string, width = 512, height = 512) =>
	sharp({ create: { width, height, channels: 3, background } });
async function pixels(print: Buffer) {
	const values = await sharp(print)
		.resize(60, 60, { fit: "fill" })
		.removeAlpha()
		.raw()
		.toBuffer();
	return (x: number, y: number) => [
		...values.subarray(3 * (y * 60 + x), 3 * (y * 60 + x + 1))
	];
}
const channel = (value: number[], at: number) =>
	assert.ok(
		value[at] > 150 && value.every((n, i) => i === at || n < 60),
		"Unexpected colour " + value
	);

test("only decoded print pixels survive, with wide spines rotated clockwise and tall spines unchanged", async () => {
	const front = await solid(red)
		.withMetadata({
			exif: { IFD0: { ImageDescription: "fixture metadata" } }
		})
		.png()
		.toBuffer();
	const back = await solid(green).webp().toBuffer();
	const spine = await solid(blue, 256, 32)
		.composite([
			{
				input: await solid(red, 128, 32).png().toBuffer(),
				top: 0,
				left: 0
			}
		])
		.png()
		.toBuffer();
	const pack = await buildTextures(
		jewel,
		{ ...item, format: "cd" },
		{ front, back, spine }
	);
	for (const image of [pack.front, pack.back, pack.spine]) {
		const meta = await sharp(image).metadata();
		assert.equal(meta.format, "jpeg");
		assert.equal(meta.exif, undefined);
		assert.equal(meta.icc, undefined);
		assert.ok(!image.includes("fixture metadata"));
	}
	channel((await pixels(pack.front))(16, 16), 0);
	channel((await pixels(pack.back))(30, 30), 1);
	const bars = await pixels(pack.spine);
	channel(bars(30, 8), 0);
	channel(bars(30, 52), 2);
	const turned = await sharp(spine).rotate(90).png().toBuffer();
	const tall = await buildTextures(sleeve, item, {
		front,
		back,
		spine: turned
	});
	assert.ok(tall.spine.equals(pack.spine));
});

test("missing spine uses cover paper unless a spine colour is specified", async () => {
	const front = await solid(red).png().toBuffer();
	const projected = await buildTextures(sleeve, item, { front });
	const specified = await buildTextures(
		sleeve,
		{ ...item, spineColor: blue },
		{ front }
	);
	channel((await pixels(projected.spine))(2, 22), 0);
	channel((await pixels(specified.spine))(2, 22), 2);
});

test("generated stationery safely draws title, artist and spine without replacing a missing reverse with the front", async () => {
	const x = {
		...item,
		artist: 'A & B <view "C">',
		title: "Süda / Проба",
		spineColor: "#153959"
	};
	const a = await buildTextures(sleeve, x, {});
	const b = await buildTextures(sleeve, { ...x, title: "Another title" }, {});
	assert.ok(!a.front.equals(b.front) && !a.spine.equals(b.spine));
	assert.ok(a.back.equals(b.back));
	const stats = await sharp(a.back).stats();
	for (const c of stats.channels) assert.equal(c.min, c.max);
	const spine = await sharp(a.spine).metadata();
	assert.ok(spine.height > 10 * spine.width);
});

test("the full-face scan supplies side A only and its centre survives an explicit finish", async () => {
	const disc = await solid(red)
		.composite([{ input: await solid(blue, 170, 170).png().toBuffer() }])
		.png()
		.toBuffer();
	const scanned = await buildTextures(
		lp,
		{ ...item, discColor: green },
		{ disc }
	);
	channel((await pixels(scanned.front))(14, 30), 0);
	assert.ok((await pixels(scanned.back))(14, 30).every(v => v < 62));
	const vinyl = {
		finish: "solid" as const,
		base: green,
		accent: red,
		translucency: 0
	};
	const pressed = await buildTextures(lp, { ...item, vinyl }, { disc });
	const p = await pixels(pressed.front);
	channel(p(23, 30), 2);
	channel(p(14, 30), 1);
	const approved = await buildTextures(
		lp,
		{ ...item, vinyl },
		{ disc, labelA: await solid(red).png().toBuffer() }
	);
	const q = await pixels(approved.front);
	channel(q(23, 30), 0);
	// A square label photograph may not leave corners on the grooves.
	channel(q(21, 21), 1);
});

test("LP 2 keeps its C/D labels and independent finish when flipped, with no LP 1 tint or scan fallback", async () => {
	const prints = {
		disc: await solid(green).png().toBuffer(),
		labelA: await solid(green).png().toBuffer(),
		labelC: await solid(red).png().toBuffer(),
		labelD: await solid(blue).webp().toBuffer()
	};
	const vinyl = {
		finish: "solid" as const,
		base: green,
		accent: blue,
		translucency: 0
	};
	const two = {
		...item,
		medium: 2 as const,
		side: "C" as const,
		discColor: green,
		vinyl
	};
	const absent = await buildTextures(lp, two, prints);
	assert.ok((await pixels(absent.front))(13, 30).every(v => v < 62));
	const film = {
		...two,
		vinyl2: {
			finish: "clear" as const,
			base: blue,
			accent: red,
			translucency: 75
		}
	};
	const c = await buildTextures(lp, film, prints);
	const d = await buildTextures(lp, { ...film, side: "D" }, prints);
	assert.ok(d.front.equals(c.back) && d.back.equals(c.front));
	channel((await pixels(d.front))(30, 30), 2);
	channel((await pixels(d.back))(30, 30), 0);
	channel((await pixels(d.back))(14, 30), 2);
	assert.ok(c.opacity! > 0 && c.opacity! < 0.5);
	const scan2 = await buildTextures(lp, two, {
		...prints,
		disc2: await solid(blue).png().toBuffer()
	});
	channel((await pixels(scan2.front))(14, 30), 2);
	await assert.rejects(buildTextures(lp, { ...two, side: "A" }, {}), /side/);
});

test("marble and splatter follow the physical copy and the pigment is mirrored, not the print", async () => {
	for (const finish of ["marble", "splatter"] as const) {
		const vinyl = { finish, base: blue, accent: red, translucency: 14 };
		const scans = {
			labelA: await solid(green).png().toBuffer(),
			labelB: await solid(red).png().toBuffer()
		};
		const a = await buildTextures(lp, { ...item, vinyl }, scans);
		const b = await buildTextures(lp, { ...item, vinyl }, scans);
		const other = await buildTextures(
			lp,
			{ ...item, copyId: "copy-8", vinyl },
			scans
		);
		assert.ok(a.front.equals(b.front));
		assert.ok(!a.front.equals(other.front));
		const front = await pixels(a.front),
			back = await pixels(a.back);
		let aligned = 0,
			unflipped = 0;
		for (let y = 0; y < 60; y++)
			for (let x = 0; x < 60; x++) {
				const radius = Math.hypot(x - 29.5, y - 29.5);
				if (radius <= 11 || radius >= 28) continue;
				aligned += Math.abs(front(x, y)[0] - back(59 - x, y)[0]);
				unflipped += Math.abs(front(x, y)[0] - back(x, y)[0]);
			}
		assert.ok(aligned < unflipped * 0.55);
		assert.ok(a.front.length + a.back.length + a.spine.length < 2_900_000);
	}
});

test("invalid images or dimensions never turn into a generated replacement", async () => {
	for (const front of [
		Buffer.from("<svg/>"),
		await solid(red, 2049, 8).png().toBuffer(),
		await solid(red, 8, 2049).webp().toBuffer(),
		Buffer.alloc(4_000_001),
		Buffer.from("89504e470d0a1a0a", "hex"),
		await solid(red).jpeg().toBuffer()
	]) {
		await assert.rejects(buildTextures(sleeve, item, { front }));
	}
});
