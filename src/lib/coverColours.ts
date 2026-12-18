import type { ShelfRecord } from "./shelfRecord";

export const tones = [
	"red",
	"orange",
	"yellow",
	"green",
	"blue",
	"purple",
	"pink",
	"light",
	"dark",
	"unknown"
] as const;
export type Tone = (typeof tones)[number];

export function readTone(value: unknown) {
	return tones.find(tone => tone === value);
}

// The thousands digit selects the colour band. The remainder places the
// cover within the band, so the public shelf needs only one number per copy.
export function toneOf(record: Pick<ShelfRecord, "coverRank">): Tone {
	return record.coverRank == null
		? "unknown"
		: tones[Math.floor(record.coverRank / 1000)] ?? "unknown";
}

export function wallRecords<T extends Pick<ShelfRecord, "coverRank">>(
	records: T[],
	tone: Tone | undefined,
	spectrum: boolean
) {
	const matching = tone ? records.filter(r => toneOf(r) === tone) : records;
	// Keep the incoming shelf order for ties, including repeated pressings.
	return spectrum
		? [...matching].sort(
				(a, b) => (a.coverRank ?? Infinity) - (b.coverRank ?? Infinity)
		  )
		: matching;
}
