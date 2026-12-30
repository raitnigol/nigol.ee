// Rebuild offline from a public catalogue and all approved full/compact exports:
// node --import tsx scripts/import-pressing-archive.ts shelf.json exports/*.json
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { confirmedRelease } from "../src/lib/confirmedRelease";
import type { ArchiveEntry } from "../src/lib/pressingArchive";
import {
	parsePublishedRecords,
	type PublishedRecord
} from "../src/lib/publishedRecord";

type Credit = { name: string; anv?: string; join?: string; role?: string };
type Company = { entity_type_name: string; name: string };
type Release = {
	id: number;
	status: string;
	formats: { name: string; qty: string }[];
	genres?: string[];
	styles?: string[];
	tracklist: {
		position: string;
		type_?: string;
		title: string;
		duration?: string;
		artists?: Credit[];
		featuring?: string[];
		extraartists?: Credit[];
	}[];
	companies?: Company[];
	manufacturing?: Company[];
	identifiers?: ArchiveEntry["identifiers"];
};

const manufacturingRoles = new Set([
	"Pressed By",
	"Glass Mastered At",
	"Mastered At",
	"Made By",
	"Manufactured By",
	"Lacquer Cut At"
]);
const marks = new Set([
	"Matrix / Runout",
	"Mastering SID Code",
	"Mould SID Code"
]);

function text(value: string) {
	if (typeof value !== "string" || !value.trim())
		throw Error("Expected a non-empty public text field");
	return value.trim();
}

// Strip Discogs' artist disambiguation suffix, retaining credited spellings.
function name(value: string) {
	return text(value).replace(/ \(\d+\)$/, "");
}
const credited = (artist: Credit) => name(artist.anv || artist.name);

function tracklist(source: Release, format: string) {
	const tracks: ArchiveEntry["tracks"] = [];
	const audio = new Set<string>();
	const positions = new Set<string>();
	let heading: string | undefined;
	for (const item of source.tracklist) {
		const title = text(item.title);
		if (item.type_ === "heading") {
			heading = title;
			continue;
		}
		if (item.type_ && item.type_ !== "track")
			throw Error("Review unrecognized track type on " + source.id);
		const position = text(item.position);
		if (positions.has(position))
			throw Error("Repeated track position on " + source.id);
		positions.add(position);
		// Subtracks such as 9a/9b and 16.1/16.2 share a CD index. Keep
		// enhanced-CD video tracks visible without counting them as audio.
		if (!/^Video\d+$/i.test(position))
			audio.add(
				format === "cd"
					? position.replace(/^(\d+(?:-\d+)?)(?:\.\d+|[a-z])$/, "$1")
					: position
			);
		const artists = item.artists ?? [];
		const artist = artists
			.map((a, i) => {
				const join = a.join?.trim();
				return (
					credited(a) +
					(i === artists.length - 1
						? ""
						: join && join !== ","
						? " " + join + " "
						: ", ")
				);
			})
			.join("");
		const featuring =
			item.featuring?.map(name) ??
			item.extraartists
				?.filter(a => /\bfeaturing\b/i.test(a.role || ""))
				.map(credited);
		tracks.push({
			position,
			title,
			...(heading && { heading }),
			...(item.duration && { duration: text(item.duration) }),
			...(artist && { artist }),
			...(featuring?.length && { featuring: featuring.join(", ") })
		});
		heading = undefined;
	}
	return { tracks, audioCount: audio.size };
}

function project(source: Release, rows: PublishedRecord[]): ArchiveEntry {
	const format = rows[0].format;
	const media = source.formats.filter(f => f.name !== "All Media");
	const mediaCount = media.reduce((n, f) => n + Number(f.qty), 0);
	const { tracks, audioCount } = tracklist(source, format);
	if (
		source.status !== "Accepted" ||
		!audioCount ||
		!Number.isSafeInteger(mediaCount) ||
		mediaCount < 1 ||
		media.some(
			f => f.name.toLowerCase() !== format || !/^[1-9]\d*$/.test(f.qty)
		) ||
		rows.some(
			row =>
				row.format !== format ||
				(row.mediaCount !== null && row.mediaCount !== mediaCount) ||
				(row.tracks !== null && row.tracks !== audioCount)
		)
	)
		throw Error(
			"Review format, media or track count for Discogs release " +
				source.id
		);
	// Construct fields explicitly. Notes, images, ownership and marketplace
	// details in the original exports never enter the public archive.
	return {
		format,
		mediaCount,
		audioCount,
		tracks,
		genres: (source.genres ?? []).map(text),
		styles: (source.styles ?? []).map(text),
		manufacturing: (source.companies ?? source.manufacturing ?? [])
			.filter(c => manufacturingRoles.has(c.entity_type_name))
			.map(c => ({ role: c.entity_type_name, name: text(c.name) }))
			// A plant can be credited separately for each disc in a set.
			.filter(
				(c, i, all) =>
					all.findIndex(
						d => d.role === c.role && d.name === c.name
					) === i
			),
		identifiers: (source.identifiers ?? [])
			.filter(i => marks.has(i.type))
			.map(i => ({
				type: i.type,
				value: text(i.value),
				...(i.description?.trim() && {
					description: text(i.description)
				})
			}))
	};
}

export function buildArchive(rows: PublishedRecord[], sources: Release[]) {
	const allowed = new Map<string, PublishedRecord[]>();
	for (const row of rows) {
		const id = confirmedRelease(row);
		if (!id) continue;
		const copies = allowed.get(id) ?? [];
		copies.push(row);
		allowed.set(id, copies);
	}
	const archive: Record<string, ArchiveEntry> = {};
	for (const source of sources) {
		const id = String(source.id);
		const copies = allowed.get(id);
		if (!copies) continue;
		if (archive[id])
			throw Error("Multiple exports for Discogs release " + id);
		archive[id] = project(source, copies);
	}
	return archive;
}

async function generate(file: string, exports: string[]) {
	if (!file || !exports.length)
		throw Error(
			"Supply public shelf JSON and full or compact Discogs exports"
		);
	const read = async (path: string) =>
		JSON.parse(await readFile(path, "utf8"));
	const rows = parsePublishedRecords(await read(file), String);
	const sources = (await Promise.all(exports.map(read))).flatMap(
		data => data.releases
	);
	const archive = buildArchive(rows, sources);
	const size = Object.keys(archive).length;
	if (!size) throw Error("No matching confirmed releases");
	const output = "data/generated/pressingArchive.json";
	const prettier = createRequire(import.meta.url)("prettier");
	const json = await prettier.format(JSON.stringify(archive, null, "\t"), {
		...(await prettier.resolveConfig(output)),
		parser: "json"
	});
	await writeFile(output, json);
	console.log(
		`Matched ${size} confirmed releases out of ${sources.length} exported releases.`
	);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
	void generate(process.argv[2], process.argv.slice(3));
