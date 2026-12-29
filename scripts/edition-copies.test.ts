import { test } from "node:test";
import assert from "node:assert/strict";
import { editions, indexedMatcher, recordTerms } from "../src/lib/catalogue";
import { shelfStats } from "../src/lib/collectionInsights";
import { collectionPreview } from "../src/lib/collectionPreview";
import { artistSchema } from "../src/lib/musicSchema";
import { prepareCatalogue } from "../src/lib/prepareCatalogue";
import { parsePublishedRecords } from "../src/lib/publishedRecord";
import { findRelease, recordPath, recordSlug } from "../src/lib/recordPath";
import { shelfPayload, unpackShelfRecord } from "../src/lib/shelfRecord";
import { collectionHits, searchHits } from "../src/lib/siteSearch";
import barcodes from "../data/generated/releaseBarcodes.json";

function discogs(path: string) {
	return {
		provider: "discogs" as const,
		url: "https://www.discogs.com/" + path
	};
}

const originals = parsePublishedRecords(
	[4, 3, 2, 1].map(n => ({
		id: "11111111-2222-3333-4444-00000000000" + n,
		copyId: "shelf-" + n,
		title: "Scorcha",
		artist: "Sean Paul",
		format: "vinyl",
		image: "https://example.com/art",
		metadataKind: "physical",
		editionConfirmed: true,
		references: [
			discogs(
				n === 1
					? "release/24328988"
					: "release/24328988-Sean-Paul-Scorcha"
			)
		]
	})),
	String
);

test("four separately imported copies keep four shelf identities and share one release", () => {
	const rows = prepareCatalogue(originals);
	assert.deepEqual(
		rows.map(r => [r.id, r.copyId]),
		originals.map(r => [r.id, r.copyId])
	);
	assert.ok(originals.every(r => !r.edition && !r.barcode));
	assert.deepEqual(
		rows.map(r => r.edition?.number),
		[1, 2, 3, 4]
	);
	assert.ok(rows.every(r => r.edition?.count === 4));
	const stats = shelfStats(rows, "all");
	assert.deepEqual(
		[stats.copies, stats.confirmedCopies, stats.editions, stats.confirmed],
		[4, 4, 1, 1]
	);
	const preview = collectionPreview(rows);
	assert.equal(preview.counts.vinyl, 4);
	assert.deepEqual(
		preview.covers.map(c => c.id),
		[originals[3].id]
	);
	const shelf = rows.map(r => unpackShelfRecord(shelfPayload(r)));
	assert.deepEqual(editions(shelf, shelf[1]), [shelf[1]]);
	assert.equal(shelf[1].edition?.number, 2);
	assert.equal(shelf[1].barcode, "602445239399");
	for (const locale of ["en", "et"] as const) {
		const hits = searchHits("602445239399", collectionHits(rows, locale));
		assert.equal(hits.length, 1);
		assert.ok(hits[0].kind === "Record" && hits[0].copies.length === 4);
		assert.equal(hits[0].href, recordPath(rows[0]));
		assert.equal(
			artistSchema(rows[0].artist, rows, locale).mainEntity
				.itemListElement.length,
			1
		);
	}
});

test("old URLs and public IDs resolve to the same canonical page even after reordering", () => {
	for (const source of [originals, [...originals].reverse()]) {
		const rows = prepareCatalogue(source);
		assert.equal(new Set(rows.map(recordPath)).size, 1);
		for (const row of originals) {
			for (const name of [row.id, recordSlug(row)]) {
				const result = findRelease(rows, name);
				assert.equal(result?.id, originals[3].id);
				assert.equal(recordSlug(result!), recordSlug(originals[3]));
			}
		}
		const remaining = prepareCatalogue(
			rows.filter(r => r.id === originals[1].id)
		);
		assert.equal(remaining[0].edition, undefined);
		assert.equal(
			findRelease(remaining, recordSlug(originals[3])),
			undefined
		);
	}
});

test("candidate references, masters, ambiguous references, different formats and pressings stay separate", () => {
	const [base] = originals;
	const alternatives = [
		{ editionConfirmed: false },
		{ metadataKind: "digital" as const },
		{ references: [discogs("master/24328988")] },
		{ references: [discogs("release/24328988"), discogs("release/3")] },
		{ format: "cd" as const },
		{ references: [discogs("release/1234")] },
		{ references: [] }
	].map((fields, n) => ({
		...base,
		...fields,
		id: "id-" + n,
		copyId: "copy-" + n
	}));
	const rows = prepareCatalogue([...originals, ...alternatives]);
	assert.equal(editions(rows, rows[0]).length, alternatives.length + 1);
	assert.ok(rows.slice(4).every(r => !r.edition));
	assert.ok(rows.slice(4, 8).every(r => !r.barcode));
	for (const query of ["unverified", "kontrollimata"]) {
		const check = indexedMatcher(query);
		assert.deepEqual(
			rows.filter(r => check(r.title, recordTerms(r))).map(r => r.id),
			["id-0"]
		);
		assert.equal(
			searchHits(query + " Scorcha", collectionHits(rows)).length,
			1
		);
	}
});

test("retail identifiers preserve leading zeros and a valid check digit", () => {
	for (const [id, code] of Object.entries(barcodes)) {
		assert.match(id, /^[1-9]\d*$/);
		assert.ok([8, 12, 13, 14].includes(code.length));
		const sum = [...code]
			.reverse()
			.reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
		assert.equal(sum % 10, 0, id);
	}
});

test("supplementary release details respect later published edits", () => {
	const record = {
		...originals[0],
		format: "cd" as const,
		references: [discogs("release/11920560")]
	};
	assert.equal(prepareCatalogue([record])[0].packaging, "Jewel Case");
	assert.equal(
		prepareCatalogue([{ ...record, packaging: "Corrected" }])[0].packaging,
		"Corrected"
	);
	assert.equal(
		prepareCatalogue([{ ...record, editionConfirmed: false }])[0].packaging,
		null
	);
});
