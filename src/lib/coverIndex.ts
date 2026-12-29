import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import ranks from "../../data/generated/coverRanks.json";
import { readCover } from "./recordCover";
import { sampleCover } from "./sampleCover";

const index = new Map(Object.entries(ranks));

// Key by exact artwork, never the artist, release or copy. No image bytes
// are retained in the data cache. Temporary failures get another try later.
const samplePublished = unstable_cache(
	async (image: string) => {
		try {
			const bytes = await readCover(image, true);
			return bytes ? await sampleCover(bytes) : null;
		} catch {
			return null;
		}
	},
	["nigol-cover-rank-v1"],
	{ revalidate: 3600 }
);

// Existing artwork needs no network. Pace a large new batch over subsequent
// reads instead of blocking the shelf on a whole import of remote artwork.
export async function coverRanksFor(records: readonly { image: string }[]) {
	const result = new Map<string, number>();
	const pending: string[] = [];
	for (const image of new Set(records.map(r => r.image))) {
		const digest = createHash("sha256")
			.update(image)
			.digest("hex")
			.slice(0, 24);
		const rank = index.get(digest);
		if (rank != null) result.set(image, rank);
		else pending.push(image);
	}
	const deadline = Date.now() + 2000;
	async function worker() {
		while (pending.length && Date.now() < deadline) {
			const image = pending.shift()!;
			const rank = await samplePublished(image).catch(() => null);
			if (rank != null) result.set(image, rank);
		}
	}
	await Promise.all(
		Array.from({ length: Math.min(4, pending.length) }, worker)
	);
	return result;
}
