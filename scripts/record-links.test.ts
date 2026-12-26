import assert from "node:assert/strict";
import { test } from "node:test";
import snapshot from "../data/generated/publishedCollection.json";
import slugs from "../src/data/recordSlugs.json";
import { referenceLabel } from "../src/lib/recordLabels";
import { recordMetadata } from "../src/lib/metadata";
import { findRelease, recordSlug, recordPath } from "../src/lib/recordPath";
import { SITE_URL } from "../src/lib/site";
import { parsePublishedRecords } from "../src/lib/publishedRecord";
import { artistSchema, recordSchema } from "../src/lib/musicSchema";
import { collectionHits } from "../src/lib/siteSearch";

const [base] = parsePublishedRecords(snapshot, String);
const black = {
	...base,
	id: "c0a89f27-ceb6-476e-9031-cdfdfdbfdb67",
	format: "vinyl" as const,
	artist: "Lana Del Rey",
	title: "Ocean Blvd",
	catalogNumber: "4859191 / 00602448591913"
};
const other = {
	...black,
	id: "vinyl-lana-del-rey-did-you-know-that-theres-a-tunnel-under-ocean-blvd",
	catalogNumber: "5553396 / 00602455533968"
};

test("assigned record names are unique, permanent and resolve only published rows", () => {
	const identifiers = new Set([
		...Object.keys(slugs),
		...snapshot.map(r => r.id)
	]);
	const paths = new Set<string>();
	for (const id of identifiers) {
		const row = { ...base, id };
		const slug = recordSlug(row);
		assert(!paths.has(slug), slug);
		assert(!["artists", "sitemap.xml"].includes(slug));
		paths.add(slug);
		assert.equal(findRelease([row], slug), row);
		assert.equal(findRelease([row], id), row);
		assert.equal(findRelease([], slug), undefined);
		assert.equal(recordSlug({ ...row, title: "Corrected" }), slug);
	}
	assert.equal(
		recordPath("de5e6b07-83e9-4846-9e23-a7a65114165f"),
		"/records/azma-mind-ei-koti-gold-vinyl"
	);
});

test("new UUID editions with identical credits survive corrections and reordering", () => {
	const first = { ...black, id: "01234567-aaaa-bbbb-cccc-000000000001" };
	const second = { ...first, id: "01234567-aaaa-bbbb-cccc-000000000002" };
	const changed = { ...first, title: "New spelling" };
	const oldName = recordSlug(first);
	assert.match(oldName, /^lana-del-rey-ocean-blvd-vinyl~/);
	assert.notEqual(oldName, recordSlug(second));
	assert.equal(findRelease([second, changed], oldName), changed);
	assert.equal(findRelease([second, changed], recordSlug(second)), second);
	assert.equal(findRelease([second], oldName), undefined);
});

test("edition-specific links agree across search, structured data and share cards", () => {
	const rows = [other, black];
	const index = collectionHits(rows).filter(h => h.kind === "Record");
	const items = artistSchema(black.artist, rows).mainEntity.itemListElement;
	const cards = rows.map((r, i) => {
		const path = recordPath(r);
		const url = SITE_URL + path;
		const meta = recordMetadata(r);
		assert.equal(meta.alternates?.canonical, url);
		assert.equal(meta.openGraph?.url, url);
		assert.equal(index[i].href, path);
		assert.equal(recordSchema(r).url, url);
		assert.equal(items[i].url, url);
		assert.match(
			String(meta.title),
			new RegExp(r.catalogNumber.split(" / ")[0])
		);
		assert.deepEqual(meta.twitter?.images, meta.openGraph?.images);
		assert.equal(
			(meta.openGraph?.images as { url: string }[])[0].url,
			url + "/share.png"
		);
		return url;
	});
	assert.notEqual(cards[0], cards[1]);
});

test("record sources distinguish the exact release from related editions in both languages", () => {
	const sources = [
		{ provider: "discogs", url: "https://www.discogs.com/release/123" },
		{ provider: "discogs", url: "https://www.discogs.com/master/456" },
		{ provider: "musicbrainz", url: "https://musicbrainz.org/release/123" },
		{
			provider: "musicbrainz",
			url: "https://musicbrainz.org/release-group/456"
		}
	] as const;
	assert.deepEqual(
		sources.map(source => referenceLabel(source, "en")),
		[
			"Discogs",
			"Discogs master",
			"MusicBrainz",
			"MusicBrainz release group"
		]
	);
	assert.deepEqual(
		sources.map(source => referenceLabel(source, "et")),
		[
			"Discogs",
			"Discogsi koondkirje",
			"MusicBrainz",
			"MusicBrainzi väljaannete rühm"
		]
	);
});
