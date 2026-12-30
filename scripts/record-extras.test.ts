import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePublishedRecords } from "../src/lib/publishedRecord";
import { prepareCatalogue } from "../src/lib/prepareCatalogue";
import { recordExtras } from "../src/lib/recordExtras";
import { relatedRecords } from "../src/lib/relatedRecords";
import { recordPath } from "../src/lib/recordPath";
import {
	packShelf,
	unpackShelf,
	shelfPayload,
	unpackShelfRecord
} from "../src/lib/shelfRecord";
import galleries from "../src/data/pressingPhotos.json";
import archive from "../data/generated/pressingArchive.json";

const [cd] = parsePublishedRecords(
	[
		{
			id: "cd-lana-del-rey-did-you-know-that-theres-a-tunnel-under-ocean-blvd",
			copyId: "20bfefef-5965-59f7-a406-9f413efe6b2a",
			artist: "Lana Del Rey",
			title: "Did You Know That There's A Tunnel Under Ocean Blvd",
			image: "/cover.jpg",
			format: "cd",
			year: "2023",
			editionConfirmed: true,
			references: [
				{
					provider: "discogs",
					url: "https://www.discogs.com/release/26525636"
				}
			]
		}
	],
	String
);
const spare = { ...cd, id: "spare", copyId: "second" };
const sibling = {
	...cd,
	id: "second-album",
	copyId: "sibling",
	title: "NFR!",
	references: []
};

test("a collector note belongs to its exact public copy, including on shared edition pages", () => {
	const rows = prepareCatalogue([spare, cd]);
	const [other, original] = rows;
	const en = recordExtras(rows, original, "en", "copy");
	assert.equal(en.notes.length, 1);
	assert.match(en.notes[0].note, /homepage/);
	assert.equal(en.notes[0].number, 2);
	assert.deepEqual(recordExtras(rows, other, "en", "copy").notes, []);
	assert.deepEqual(
		recordExtras(rows, other, "en", "edition").notes,
		en.notes
	);
	assert.match(
		recordExtras(rows, original, "et", "copy").notes[0].note,
		/Avalehe/
	);
	assert.deepEqual(recordExtras([other], other, "en", "edition").notes, []);
	const different = { ...cd, id: "different" };
	assert.deepEqual(
		recordExtras([different], different, "en", "copy").notes,
		[]
	);
});

test("reference galleries use reviewed Discogs images for matching editions only", () => {
	for (const [id, views] of Object.entries(galleries)) {
		assert(Object.hasOwn(archive, id));
		const sources = Object.values(views);
		assert.equal(new Set(sources).size, sources.length);
		for (const src of sources)
			assert.equal(new URL(src).origin, "https://i.discogs.com");
	}
	const en = recordExtras([cd], cd, "en", "copy"),
		et = recordExtras([cd], cd, "et", "copy");
	assert.equal(en.images.length, 3);
	assert.equal(et.images[0].alt, "Tagakaas");
	assert.equal(en.images[0].alt, "Back cover");
	assert.equal(
		recordExtras([cd], { ...cd, image: en.images[0].src }, "en", "copy")
			.images.length,
		2
	);
	for (const row of [
		{ ...cd, editionConfirmed: false },
		{ ...cd, references: [] },
		{ ...cd, tracks: 99 }
	]) {
		const extras = recordExtras([row], row, "en", "copy");
		assert.equal(extras.details, undefined);
		assert.deepEqual(extras.images, []);
	}
	const mixed = prepareCatalogue([cd, { ...spare, tracks: 99 }]);
	assert.equal(
		recordExtras(mixed, mixed[0], "en", "edition").details,
		undefined
	);
});

test("related links prefer other albums by this artist and collapse repeated copies", () => {
	const peer = {
		...sibling,
		id: "different",
		artist: "Another artist",
		copyId: "peer"
	};
	const rows = prepareCatalogue([
		cd,
		spare,
		peer,
		sibling,
		{ ...sibling, id: "repeat", copyId: "repeat", format: "vinyl" },
		{ ...cd, id: "same", copyId: "same", format: "vinyl", references: [] }
	]);
	const links = relatedRecords(rows, rows[1], "et");
	assert.deepEqual(
		links.map(r => r.href),
		[recordPath(sibling), recordPath(peer)]
	);
	assert.equal(links[0].reason, "Sama artist");
	assert.deepEqual(relatedRecords(rows.slice(0, 2), rows[0], "en"), []);
});

test("shelf transport preserves all 204 individual copies, order, optional fields and public keys", () => {
	const rows = prepareCatalogue(
		Array.from({ length: 204 }, (_, i) => ({
			...cd,
			id: i === 0 ? cd.id : "release-" + i,
			copyId: "instance-" + i,
			editionConfirmed: i % 3 === 0,
			description: i % 9 === 0 ? "Signed" : "",
			image: i % 4 ? cd.image : "/unknown.jpg",
			collectionId: "server-only-field",
			sortOrder: i
		}))
	);
	const ranks = new Map([[cd.image, 0]]);
	const json = JSON.stringify(packShelf(rows, ranks));
	assert(!json.includes("server-only-field"));
	const decoded = unpackShelf(JSON.parse(json));
	assert.equal(new Set(decoded.map(r => r.copyId)).size, 204);
	assert.deepEqual(
		decoded,
		rows.map(r =>
			unpackShelfRecord({
				...shelfPayload(r),
				...(ranks.has(r.image) && { coverRank: 0 })
			})
		)
	);
	assert.deepEqual(unpackShelf(packShelf([], ranks)), []);
});
