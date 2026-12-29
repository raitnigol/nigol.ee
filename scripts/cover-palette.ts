import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { sampleCover } from "../src/lib/sampleCover";

// Offline imports add to the existing index so previous selections and
// fallback artwork stay classified. Write only digests and colour ranks.
async function generate(file: string) {
	const inputs: Record<string, string> = JSON.parse(
		await readFile(file, "utf8")
	);
	const index: Record<string, number> = JSON.parse(
		await readFile("data/generated/coverRanks.json", "utf8")
	);
	for (const [url, filename] of Object.entries(inputs)) {
		const key = createHash("sha256").update(url).digest("hex").slice(0, 24);
		index[key] = await sampleCover(filename);
	}
	const ordered = Object.fromEntries(
		Object.keys(index)
			.sort()
			.map(key => [key, index[key]])
	);
	await writeFile(
		"data/generated/coverRanks.json",
		JSON.stringify(ordered, null, "\t") + "\n"
	);
}
if (
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	if (!process.argv[2])
		throw Error(
			"Supply a JSON map of public artwork URLs to approved local image files"
		);
	void generate(process.argv[2]);
}
