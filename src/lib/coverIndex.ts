import "server-only";
import { createHash } from "node:crypto";
import ranks from "../../data/generated/coverRanks.json";

const index = new Map(Object.entries(ranks));

// Match the exact public image rather than the title or the copy ID.
// A replacement cover stays unclassified until it has been sampled.
export function lookupCoverRank(image: string) {
	return index.get(
		createHash("sha256").update(image).digest("hex").slice(0, 24)
	);
}
