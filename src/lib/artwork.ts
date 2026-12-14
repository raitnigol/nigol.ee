import type { ArtView, DigitalArtwork } from "../data/digitalArt";

export const fullView: ArtView = {
	id: "",
	label: "Full",
	left: 0,
	top: 0,
	size: 1
};

export function artworkId(work: DigitalArtwork) {
	return work.fileName.replace(/\.[^.]+$/, "");
}

export function artworkHash(work: DigitalArtwork, view: ArtView) {
	return "#" + artworkId(work) + (view.id ? "/" + view.id : "");
}

export function resolveArtwork(works: readonly DigitalArtwork[], hash: string) {
	const [slug] = hash.slice(1).split("/");
	const index = Math.max(
		0,
		works.findIndex(work => artworkId(work) === slug)
	);
	const work = works[index];
	const view =
		work.details?.find(item => artworkHash(work, item) === hash) ??
		fullView;
	return { index, view };
}

export function viewTransform({ left, top, size }: ArtView) {
	return `scale(${1 / size}) translate(${-100 * left}%, ${-100 * top}%)`;
}

// Work in original pixels so a keyboard step always moves one source pixel.
export function sourcePixel(fraction: number, dimension: number) {
	return Math.min(
		dimension - 1,
		Math.max(0, Math.floor(fraction * dimension))
	);
}

export function hexColour(data: Uint8ClampedArray) {
	return (
		"#" +
		Array.from(data.subarray(0, 3), channel =>
			channel.toString(16).padStart(2, "0")
		)
			.join("")
			.toUpperCase()
	);
}
