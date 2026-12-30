import { test } from "node:test";
import assert from "node:assert/strict";
import { buildArchive } from "./import-pressing-archive";
import { parsePublishedRecords } from "../src/lib/publishedRecord";
import { pressingArchive } from "../src/lib/pressingArchive";
import archive from "../data/generated/pressingArchive.json";

const ref = (id: string) => ({
	provider: "discogs" as const,
	url: "https://www.discogs.com/release/" + id
});
const [row] = parsePublishedRecords(
	[
		{
			id: "copy",
			copyId: "one",
			artist: "Sean Paul",
			title: "Scorcha",
			format: "vinyl",
			mediaCount: 1,
			tracks: 16,
			metadataKind: "physical",
			editionConfirmed: true,
			references: [ref("24328988-Sean-Paul-Scorcha")]
		}
	],
	String
);

test("only one exact confirmed reference can supply a matching physical edition", () => {
	const details = pressingArchive(row)!;
	assert.equal(details.releaseId, "24328988");
	assert.deepEqual(details.tracks[7], {
		position: "A8",
		title: "Dynamite",
		featuring: "Sia"
	});
	assert.equal(details.tracks[9].position, "B1");
	assert.deepEqual(
		pressingArchive({ ...row, id: "other", copyId: "two" }),
		details
	);
	for (const changes of [
		{ editionConfirmed: false },
		{ metadataKind: "digital" as const },
		{ format: "cd" as const },
		{ tracks: 14 },
		{ mediaCount: 2 },
		{ references: [] },
		{ references: [ref("27343557")] },
		{ references: [ref("24328988"), ref("26525636")] },
		{
			references: [
				{ ...ref(""), url: "https://www.discogs.com/master/24328988" }
			]
		}
	])
		assert.equal(pressingArchive({ ...row, ...changes }), undefined);
});

test("pressing variants, subtracks, sides, headings and enhanced video positions stay distinct", () => {
	const cd = archive["26525636"];
	assert.equal(
		cd.identifiers.filter(i => i.type === "Matrix / Runout").length,
		5
	);
	assert.deepEqual(
		archive["11920560"].tracks.slice(8, 10).map(i => i.position),
		["9a", "9b"]
	);
	assert.equal(archive["11920560"].audioCount, 13);
	const enhanced = archive["258060"];
	assert.equal(enhanced.audioCount, 22);
	assert.deepEqual(
		enhanced.tracks.slice(-2).map(i => i.position),
		["Video1", "Video2"]
	);
	assert.deepEqual(
		archive["14575533"].tracks
			.filter(t => "heading" in t)
			.map(t => t.position),
		["1-1", "2-1"]
	);
	assert.equal(archive["33694608"].tracks.at(-1)?.position, "DIII");
	assert.equal(archive["3917554"].tracks[0].duration, "3:26");
});

test("the importer never publishes unrelated releases, private fields or ambiguous exports", () => {
	const item = {
		id: 24328988,
		status: "Accepted",
		formats: [{ name: "Vinyl", qty: "1" }],
		notes: "private",
		images: [{ uri: "private" }],
		copies: 90,
		genres: ["Pop"],
		styles: ["Dancehall"],
		tracklist: [
			{ type_: "heading", position: "", title: "Bonus" },
			{
				position: "A1",
				title: "Example",
				featuring: ["Guest (2)"],
				notes: "private"
			},
			{
				position: "B1",
				title: "Example 2",
				extraartists: [{ role: "Featuring", name: "Guest 2" }]
			}
		],
		manufacturing: [
			{ name: "Plant", entity_type_name: "Pressed By", catno: "private" },
			{ name: "Plant", entity_type_name: "Pressed By", catno: "second" },
			{ name: "private", entity_type_name: "Distributed By" }
		],
		identifiers: [
			{
				type: "Matrix / Runout",
				value: "0001",
				description: "Side A",
				notes: "private"
			},
			{ type: "Other", value: "private" }
		]
	};
	const allowed = { ...row, tracks: 2 };
	const imported = buildArchive(
		[allowed, { ...allowed, copyId: "two" }],
		[item, { ...item, id: 27343557 }]
	);
	assert.deepEqual(imported, {
		"24328988": {
			format: "vinyl",
			mediaCount: 1,
			audioCount: 2,
			genres: ["Pop"],
			styles: ["Dancehall"],
			tracks: [
				{
					position: "A1",
					title: "Example",
					heading: "Bonus",
					featuring: "Guest"
				},
				{ position: "B1", title: "Example 2", featuring: "Guest 2" }
			],
			manufacturing: [{ role: "Pressed By", name: "Plant" }],
			identifiers: [
				{
					type: "Matrix / Runout",
					value: "0001",
					description: "Side A"
				}
			]
		}
	});
	assert.deepEqual(
		buildArchive([{ ...allowed, editionConfirmed: false }], [item]),
		{}
	);
	assert.throws(() => buildArchive([row], [item]), /track count/);
	assert.throws(
		() => buildArchive([allowed], [item, item]),
		/Multiple exports/
	);
});
