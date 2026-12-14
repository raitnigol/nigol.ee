import type { PublishedRecord } from "./publishedRecord";

export const plinthEnabled = process.env.NEXT_PUBLIC_PLINTH_SHELVES === "1";
export const browse = "~";
const identifier = /^[a-zA-Z0-9_-]{1,256}$/;

export function isPlinthTarget(value: string) {
	return value === browse || identifier.test(value);
}

// Use the physical copy, never the album's public permalink or Spotify ID.
export function plinthHref(
	record?: Pick<PublishedRecord, "copyId" | "format">
) {
	if (!plinthEnabled) return null;
	if (
		record &&
		(record.format === "mixed" || !identifier.test(record.copyId))
	)
		return null;
	return "/physical-media?shelf=" + (record?.copyId ?? browse);
}
