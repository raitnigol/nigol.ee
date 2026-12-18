import { translator, type Locale } from "../lib/i18n";
import type { StaticImageData } from "next/image";
import pinkBlossoms from "../assets/art/pink-blossoms-butterflies.webp";

export interface ArtView {
	id: string;
	label: string;
	// Fractions of the original width and height, measured from the top left.
	left: number;
	top: number;
	size: number;
}

export interface DigitalArtwork {
	image: StaticImageData;
	fileName: string;
	alt: string;
	title?: string;
	year?: number;
	details?: readonly ArtView[];
	palette?: readonly string[];
}

export function digitalArtFor(locale: Locale): readonly DigitalArtwork[] {
	const t = translator(locale);
	return [
		{
			image: pinkBlossoms,
			fileName: "pink-blossoms-butterflies.webp",
			alt: t(
				"Pink blossoms and butterflies with a translucent Windows recovery screen.",
				"Roosad õied ja liblikad ning poolläbipaistev Windowsi taastekuva."
			),
			title: "Pink blossoms & butterflies",
			details: [
				{
					id: "butterfly",
					label: t("Butterfly", "Liblikas"),
					left: 0.045,
					top: 0.18,
					size: 0.3
				},
				{
					id: "recovery",
					label: t("Recovery", "Taaste"),
					left: 0.535,
					top: 0.065,
					size: 0.43
				},
				{
					id: "moon",
					label: t("Moon", "Kuu"),
					left: 0.185,
					top: 0.435,
					size: 0.36
				},
				{
					id: "wings",
					label: t("Wings", "Tiivad"),
					left: 0.515,
					top: 0.575,
					size: 0.31
				}
			],
			palette: ["#F5E3FB", "#FFA8D8", "#CE3CA0", "#751F80", "#1B0033"]
		}
	];
}
export const digitalArt = digitalArtFor("en");
export const artCardWork = digitalArt[0];
