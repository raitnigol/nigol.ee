import sharp from "sharp";
import { tones } from "./coverColours";

const edges = [-15, 15, 43, 73, 167, 251, 293, 345];

export function coverRank(rgb: Uint8Array) {
	const bins = Array.from({ length: 7 }, () => ({ weight: 0, hue: 0 }));
	let brightness = 0,
		pixels = 0;
	for (let i = 0; i < rgb.length; i += 3) {
		const r = rgb[i],
			g = rgb[i + 1],
			b = rgb[i + 2];
		const hi = Math.max(r, g, b),
			lo = Math.min(r, g, b),
			spread = hi - lo;
		pixels++;
		brightness += 0.2126 * r + 0.7152 * g + 0.0722 * b;
		// Discount paper, shadows and black borders. A small saturated
		// accent on a greyscale sleeve should not dictate its entire band.
		if (spread < 22 || hi < 42 || spread / hi < 0.14) continue;
		let hue =
			60 *
			(hi === r
				? (g - b) / spread
				: hi === g
				? 2 + (b - r) / spread
				: 4 + (r - g) / spread);
		if (hue < -15) hue += 360;
		if (hue >= 345) hue -= 360;
		// Pale reds read as pink. Give strongly coloured backgrounds more
		// influence than low-chroma warm midtones in portraits.
		if (hue < 7 && lo > 112 && hi >= 185) hue = 342;
		const bin = bins[edges.findIndex(edge => edge > hue) - 1];
		const weight =
			Math.min(1, spread / 110) *
			(hue >= 15 && hue < 43 && spread < 100 ? 0.68 : 1);
		bin.weight += weight;
		bin.hue += hue * weight;
	}
	if (!pixels) throw Error("No pixels");
	const light = brightness / pixels;
	let band = 0;
	for (let i = 1; i < bins.length; i++)
		if (bins[i].weight > bins[band].weight) band = i;
	const { weight, hue } = bins[band];
	if (weight / pixels < 0.066)
		return (
			(light >= 128 ? tones.indexOf("light") : tones.indexOf("dark")) *
				1000 +
			Math.round(255 - light)
		);
	const position =
		(hue / weight - edges[band]) / (edges[band + 1] - edges[band]);
	return band * 1000 + Math.round(position * 999);
}

export async function sampleCover(source: Buffer | string) {
	const pixels = await sharp(source, { limitInputPixels: 16_000_000 })
		.rotate()
		.resize(48, 48, { fit: "fill" })
		.flatten()
		.toColourspace("srgb")
		.raw()
		.toBuffer();
	return coverRank(pixels);
}
