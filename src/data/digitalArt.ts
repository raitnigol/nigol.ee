export interface DigitalArtwork {
	image: `/images/art/${string}`;
	alt: string;
	width: number;
	height: number;
	title?: string;
	year?: number;
}

// Add artwork from public/images/art in the order it should appear.
export const digitalArt: readonly DigitalArtwork[] = [];
