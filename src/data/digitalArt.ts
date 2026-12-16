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

export const artCardWork: DigitalArtwork = {
	image: pinkBlossoms,
	fileName: "pink-blossoms-butterflies.webp",
	alt: "Pink blossoms and butterflies with a translucent Windows recovery screen.",
	title: "Pink blossoms & butterflies",
	details: [
		{
			id: "butterfly",
			label: "Butterfly",
			left: 0.045,
			top: 0.18,
			size: 0.3
		},
		{
			id: "recovery",
			label: "Recovery",
			left: 0.535,
			top: 0.065,
			size: 0.43
		},
		{ id: "moon", label: "Moon", left: 0.185, top: 0.435, size: 0.36 },
		{ id: "wings", label: "Wings", left: 0.515, top: 0.575, size: 0.31 }
	],
	palette: ["#F5E3FB", "#FFA8D8", "#CE3CA0", "#751F80", "#1B0033"]
};

export const digitalArt: readonly DigitalArtwork[] = [artCardWork];
