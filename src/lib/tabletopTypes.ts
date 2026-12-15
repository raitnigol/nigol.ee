// Inputs are projected by the public shelf endpoint. No URLs or original
// catalogue objects cross into the model writers.
export type ModelSpec = {
	kind: string;
	widthMm: number;
	heightMm: number;
	thicknessMm: number;
};
export type Finish = {
	finish: "solid" | "clear" | "marble" | "splatter";
	base: string;
	accent: string;
	translucency: number;
};
export type PrintItem = {
	artist: string;
	title: string;
	copyId: string;
	format: "vinyl" | "cd";
	medium: 1 | 2;
	side: "A" | "B" | "C" | "D";
	vinyl?: Finish;
	vinyl2?: Finish;
	discColor?: string;
	spineColor?: string;
};
export type ModelTextures = {
	front: Buffer;
	back: Buffer;
	spine: Buffer;
	opacity?: number;
};
