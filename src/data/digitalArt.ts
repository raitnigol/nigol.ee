import type { StaticImageData } from "next/image";
import pinkBlossoms from "../assets/art/pink-blossoms-butterflies.webp";

export interface DigitalArtwork {
	image: StaticImageData;
	alt: string;
	title?: string;
	year?: number;
}

// Static imports preserve the source file and generate versioned asset URLs.
// Keep entries in display order. Titles and dates are optional.
export const digitalArt: readonly DigitalArtwork[] = [
	{
		image: pinkBlossoms,
		alt: "Pink blossoms and butterflies with a translucent Windows recovery screen."
	}
];
