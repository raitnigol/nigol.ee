import { test } from "node:test";
import assert from "node:assert/strict";
import { filterRecords } from "../src/lib/catalogue";
import { localPath } from "../src/lib/i18n";
import { prepareCatalogue } from "../src/lib/prepareCatalogue";
import { parsePublishedRecords } from "../src/lib/publishedRecord";
import { editionId, recordPath } from "../src/lib/recordPath";
import { shelfPayload, unpackShelfRecord } from "../src/lib/shelfRecord";
import { collectionHits, searchHits } from "../src/lib/siteSearch";
import { songIndex } from "../src/lib/songIndex";
import { songLabel, type SongIndex } from "../src/lib/trackSearch";

const rows = prepareCatalogue(
	parsePublishedRecords(
		[1, 2, 3, 4].map(n => ({
			id: "scorcha-" + n,
			copyId: "copy-" + n,
			title: "Scorcha",
			artist: "Sean Paul",
			format: "vinyl",
			year: "2022",
			mediaCount: 1,
			tracks: 16,
			description: n === 1 ? "Signed" : "Sticker",
			metadataKind: "physical",
			editionConfirmed: true,
			references: [
				{
					provider: "discogs",
					url: "https://www.discogs.com/release/24328988"
				}
			]
		})),
		String
	)
);
const shelf = rows.map(shelfPayload).map(unpackShelfRecord);
const songs = songIndex(rows);
const key = editionId(rows[0]);

test("one compact tracklist per confirmed release, even with multiple copies", () => {
	assert.equal(songs.size, 1);
	const list = songs.get(key);
	assert.equal(list?.length, 16);
	assert.ok(list?.every(song => song.length === 2));
	assert.deepEqual(list[7], ["A8", "Dynamite"]);
	for (const change of [
		{ editionConfirmed: false },
		{ tracks: 15 },
		{ references: [] }
	]) {
		const source = prepareCatalogue([{ ...rows[0], ...change }]);
		assert.equal(songIndex(source).size, 0);
	}
	// The shelf and Ctrl+K use the same release key. Don't share a list
	// when an otherwise identical copy conflicts with the archive.
	assert.equal(
		songIndex([...rows.slice(0, 3), { ...rows[3], tracks: 15 }]).size,
		0
	);
});

test("Ctrl+K links to the matching song, the shelf retains each copy in both languages", () => {
	const path = recordPath(rows[0]);
	for (const locale of ["en", "et"] as const) {
		const query =
			locale === "en"
				? "Sean Paul Dynamite format:vinyl year:2022"
				: "formaat:vinüül Sean Paul Dynamite aasta:2022";
		const hits = collectionHits(rows, locale, songs);
		const results = searchHits(query, hits);
		assert.equal(results.length, 1);
		const result = results[0];
		assert.ok(result.kind === "Record" && result.matchedSong);
		assert.equal(result.copies.length, 4);
		assert.deepEqual(result.matchedSong, ["A8", "Dynamite"]);
		assert.equal(
			songLabel(result.matchedSong, locale),
			(locale === "et" ? "Lugu" : "Track") + " A8 · Dynamite"
		);
		assert.equal(
			localPath(result.href, locale),
			(locale === "et" ? "/et" : "") + path + "?track=A8#tracklist"
		);
		const copies = filterRecords(shelf, "all", query, "shelf", songs);
		assert.deepEqual(
			copies.map(r => r.copyId),
			rows.map(r => r.copyId)
		);
		for (const copy of copies)
			assert.deepEqual(copy.matchedSong, result.matchedSong);
		assert.equal(searchHits("Scorcha", hits)[0].href, path);
		assert.ok(shelf.every(r => !r.matchedSong));
	}
});

test("a song and every filter must match one track on one copy", () => {
	const hits = collectionHits(rows, "en", songs);
	for (const query of [
		"Dynamite Calling",
		"Dynamite signed sticker",
		"Dynamite unverified",
		"Dynamite year:2021",
		"Dynamite format:cd"
	]) {
		assert.deepEqual(searchHits(query, hits), []);
		assert.deepEqual(
			filterRecords(shelf, "all", query, "shelf", songs),
			[]
		);
	}
	assert.deepEqual(
		filterRecords(shelf, "cd", "Dynamite", "shelf", songs),
		[]
	);
	const signed = filterRecords(
		shelf,
		"all",
		"Dynamite signed",
		"shelf",
		songs
	);
	assert.deepEqual(
		signed.map(r => r.copyId),
		["copy-1"]
	);
});

test("exact normalized titles take priority and positions are URL-encoded", () => {
	const index: SongIndex = new Map([
		[
			key,
			[
				["A1", "Mängupoiss (Remix)"],
				["B 1/2", "Mängupoiss"]
			]
		]
	]);
	const query = "mangu-poiss";
	const hit = searchHits(query, collectionHits(rows, "et", index))[0];
	assert.ok(hit.kind === "Record");
	assert.deepEqual(hit.matchedSong, ["B 1/2", "Mängupoiss"]);
	assert.equal(hit.href, recordPath(rows[0]) + "?track=B%201%2F2#tracklist");
	assert.deepEqual(
		filterRecords(shelf, "all", query, "shelf", index)[0].matchedSong,
		hit.matchedSong
	);
});

test("literal punctuation, album names and tracks already in pressing notes keep the right links", () => {
	const index: SongIndex = new Map([
		[
			key,
			[
				["A1", "Scorcha"],
				["B1", "Cause Oui !"],
				["B2", "Still D.R.E."]
			]
		]
	]);
	const hits = collectionHits(
		[{ ...rows[0], description: "Includes Still D.R.E." }],
		"en",
		index
	);
	const path = recordPath(rows[0]);
	assert.equal(searchHits("Scorcha", hits)[0].href, path);
	assert.equal(
		searchHits("Still DRE", hits)[0].href,
		path + "?track=B2#tracklist"
	);
	assert.equal(
		searchHits("Cause Oui !", hits)[0].href,
		path + "?track=B1#tracklist"
	);
	assert.deepEqual(searchHits("Cause Oui ?", hits), []);
	assert.deepEqual(searchHits("?", hits), []);
});
