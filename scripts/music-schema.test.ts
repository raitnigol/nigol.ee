import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JsonLd } from "../src/components/JsonLd";
import { physicalReleases } from "../src/data/pohhu";
import {
	artistSchema,
	musicSchema,
	recordSchema,
	releaseSchema,
	releaseTitle
} from "../src/lib/musicSchema";
import { profileSchema } from "../src/lib/profileSchema";
import { parsePublishedRecords } from "../src/lib/publishedRecord";
import { SITE_URL } from "../src/lib/site";

const [record] = parsePublishedRecords(
	[
		{
			id: "vinyl / #1",
			copyId: "private-copy",
			collectionId: "private-collection",
			title: "Igor",
			artist: "Tyler, The Creator",
			format: "vinyl",
			year: "2019",
			label: "Digital label",
			metadataKind: "digital",
			spotifyUrl: "https://open.spotify.com/track/abc"
		}
	],
	() => "/placeholder.jpg"
);

test("release titles and album credits distinguish performers from funders", () => {
	assert.equal(
		musicSchema.mainEntity.founder["@id"],
		profileSchema.mainEntity["@id"]
	);
	for (const release of physicalReleases) {
		const schema = releaseSchema(release);
		assert.equal(schema["@type"], "MusicRelease");
		assert.equal(schema.releaseOf["@type"], "MusicAlbum");
		assert.deepEqual(
			schema.releaseOf.byArtist.map(a => a.name),
			release.artists
		);
		assert.deepEqual(
			schema.funder.map(f => f.name),
			["$.pohhu¥", "963 Records"]
		);
		assert.ok(musicSchema.mentions.some(m => m["@id"] === schema["@id"]));
		assert.doesNotMatch(JSON.stringify(schema), /spotify\.com\/track/);
		assert.equal(
			schema.musicReleaseFormat,
			release.format === "CD"
				? "https://schema.org/CDFormat"
				: "https://schema.org/CassetteFormat"
		);
		assert.equal(
			releaseTitle(release),
			release.format === "CD"
				? "12 LIITRIT — Benakanister & mehkel (CD)"
				: "PÄRNU–TARTU MIXTAPE — SKIZØ & Benakanister (Cassette)"
		);
	}
});

test("only the linked CD shares the funded release identity", () => {
	const cd = physicalReleases.find(r => r.slug === "12-liitrit");
	assert.ok(cd?.recordId);
	const copy = {
		...record,
		id: cd.recordId,
		artist: "Benakanister, mehkel",
		title: cd.title,
		format: "cd" as const
	};
	const funded = releaseSchema(cd);
	assert.equal(recordSchema(copy)["@id"], funded["@id"]);
	assert.deepEqual(recordSchema(copy).releaseOf, funded.releaseOf);
	assert.notEqual(
		recordSchema({ ...copy, id: "another-cd" })["@id"],
		funded["@id"]
	);
});

test("artist listings preserve punctuation and count each public release once", () => {
	const page = artistSchema(record.artist, [
		record,
		{ ...record, copyId: "second" },
		{ ...record, id: "second-edition" }
	]);
	assert.equal(
		page.url,
		SITE_URL + "/records/artists/Tyler%2C%20The%20Creator"
	);
	assert.deepEqual(
		page.about.map(a => a.name),
		[record.artist]
	);
	assert.deepEqual(page.about, recordSchema(record).releaseOf.byArtist);
	const items = page.mainEntity.itemListElement;
	assert.deepEqual(
		items.map(item => item.position),
		[1, 2]
	);
	assert.equal(items[0].url, SITE_URL + "/records/vinyl%20%2F%20%231");
});

test("omit private fields and unconfirmed physical details from release data", () => {
	const vinyl = recordSchema(record);
	assert.equal(vinyl.musicReleaseFormat, "https://schema.org/VinylFormat");
	assert.doesNotMatch(
		JSON.stringify(vinyl),
		/2019|Digital label|spotify|private-/
	);
	const mixed = recordSchema({
		...record,
		format: "mixed",
		metadataKind: "physical",
		editionConfirmed: true,
		label: "Example",
		catalogNumber: "ABC-1"
	});
	assert.equal(mixed.musicReleaseFormat, undefined);
	assert.equal(mixed.recordLabel?.name, "Example");
	assert.equal(mixed.catalogNumber, "ABC-1");
});

test("catalogue text cannot end the JSON-LD script", () => {
	const data = recordSchema({
		...record,
		title: "</script><script>1</script> & <3"
	});
	const html = renderToStaticMarkup(createElement(JsonLd, { data }));
	assert.equal(html.match(/<script/g)?.length, 1);
	assert.equal(html.match(/<\/script>/g)?.length, 1);
	const match = html.match(
		/^<script type="application\/ld\+json">([^<]+)<\/script>$/
	);
	assert.ok(match);
	assert.deepEqual(JSON.parse(match[1]), data);
});
