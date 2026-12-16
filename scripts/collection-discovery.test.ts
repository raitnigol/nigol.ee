import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import sitemap from "../src/app/sitemap";
import { physicalReleases, releasePath } from "../src/data/pohhu";
import {
	artistPath,
	editions,
	editRecordQuery,
	parseRecordQuery,
	filterRecords,
	readFilters,
	setFilters,
	shelfPath
} from "../src/lib/catalogue";
import { artworkMetadata, pageMetadata } from "../src/lib/metadata";
import { parsePublishedRecords } from "../src/lib/publishedRecord";
import { SITE_URL } from "../src/lib/site";
import { collectionHits, searchHits } from "../src/lib/siteSearch";

const [record] = parsePublishedRecords(
	[
		{
			id: "album",
			copyId: "copy-1",
			artist: "A$AP Rocky",
			title: "AT.LONG.LAST.A$AP",
			format: "cd",
			year: "2015",
			country: "Japan",
			catalogNumber: "XYZ-001",
			description: "Sleeve notes",
			editionConfirmed: true,
			image: "/images/physical-media/covers/album.webp"
		}
	],
	String
);

test("shelf searches handle symbols, diacritics and pressing details", () => {
	const rows = [
		record,
		{
			...record,
			artist: "Mängupoiss Käru",
			title: "Lugu",
			id: "local",
			year: null
		}
	];
	for (const query of [
		"ASAP rocky",
		"AT LONG LAST ASAP",
		"rocky xyz001 japan",
		"a$ap rocky 2015 CD"
	]) {
		assert.deepEqual(filterRecords(rows, "all", query, "shelf"), [record]);
	}
	assert.equal(
		filterRecords(rows, "cd", "mangupoiss karu", "artist")[0].id,
		"local"
	);
	assert.deepEqual(filterRecords(rows, "vinyl", "ASAP", "shelf"), []);
	assert.equal(
		filterRecords([...rows].reverse(), "all", "", "old")[0],
		record
	);
});

test("shared filters round-trip without copying the open Plinth shelf", () => {
	const params = new URLSearchParams("shelf=copy-1");
	const filters = readFilters(
		new URLSearchParams("q=A%24AP+Rocky&format=vinyl&sort=new&view=list")
	);
	setFilters(params, filters);
	assert.equal(params.get("shelf"), "copy-1");
	const href = shelfPath(filters);
	assert.equal(
		href,
		"/physical-media?q=A%24AP+Rocky&format=vinyl&sort=new&view=list#collection"
	);
	assert.deepEqual(
		readFilters(new URL(href, SITE_URL).searchParams),
		filters
	);
	const defaults = readFilters(
		new URLSearchParams("format=dvd&sort=unknown&view=undefined")
	);
	setFilters(params, defaults);
	assert.equal(params.toString(), "shelf=copy-1");
	assert.equal(shelfPath(defaults), "/physical-media#collection");
});

test("edition tables group identical credits and titles once per release", () => {
	const work = { ...record, title: "Don't Stop" };
	const lp = { ...work, id: "lp", copyId: "copy-2", title: "DON’T   STOP" };
	const rows = [
		work,
		lp,
		{ ...lp, copyId: "copy-3" },
		{ ...work, id: "deluxe", title: "Don't Stop (Deluxe)" },
		{ ...work, id: "cover", artist: "Another artist" }
	];
	assert.deepEqual(
		editions(rows, work).map(r => r.id),
		["album", "lp"]
	);
	assert.equal(editions(rows, rows[3]).length, 1);
	assert.equal(editions(rows, lp)[0], lp);
});

test("site search leads with the artist and returns only public navigation fields", () => {
	const rows = collectionHits([record, { ...record, copyId: "copy-2" }]);
	const matches = searchHits("asap rocky", rows);
	assert.equal(matches.length, 2);
	assert.deepEqual(matches[0], {
		kind: "Artist",
		name: "A$AP Rocky",
		href: "/records/artists/A%24AP%20Rocky",
		detail: "2 records"
	});
	assert.equal(matches[1].href, "/records/album");
	assert.equal(searchHits("xyz001 Japan", rows)[0].name, record.title);
	assert.doesNotMatch(
		JSON.stringify(rows),
		/copy-[12]|Sleeve notes|description|copyId/
	);
	assert.equal(
		artistPath("Ü / A & B"),
		"/records/artists/%C3%9C%20%2F%20A%20%26%20B"
	);
});

test("both link previews use the actual cover, with the site fallback for missing artwork", () => {
	const meta = pageMetadata("Test", "Test release", "/records/album");
	for (const src of [record.image, "https://i.scdn.co/image/test"]) {
		const release = artworkMetadata(meta, src, record.title);
		const expected = [
			{ url: new URL(src, SITE_URL).href, alt: record.title }
		];
		assert.deepEqual(release.openGraph?.images, expected);
		assert.deepEqual(release.twitter?.images, expected);
	}
	for (const src of [
		"",
		"/images/physical-media/covers/placeholder.jpg",
		"http://example.org/cover"
	]) {
		assert.equal(artworkMetadata(meta, src, record.title), meta);
	}
});

test("the music archive, releases and artist directory are discoverable", () => {
	const locations = new Set(sitemap().map(item => item.url));
	for (const path of [
		"/records/artists",
		"/music/kivi-baar",
		...physicalReleases.map(releasePath)
	])
		assert.ok(locations.has(SITE_URL + path));
	for (const item of physicalReleases) {
		assert.ok(existsSync("public" + item.coverImage));
		assert.match(
			item.spotifyUrl,
			/^https:\/\/open\.spotify\.com\/(album|track)\/[a-zA-Z0-9]+$/
		);
	}
});

test("signed, autographed and RSD work on the shelf and in public search", () => {
	const signed = {
		...record,
		description:
			"Autographed gold edition, limited to 50 hand-numbered copies."
	};
	const other = {
		...record,
		title: "Other",
		id: "other",
		description: "Record Store Day 2025 edition."
	};
	const rows = [
		signed,
		other,
		{
			...record,
			id: "unsigned",
			title: "Unsigned",
			description: "Not autographed. Designed in Tallinn."
		}
	];
	const index = collectionHits(rows);
	for (const [query, target] of [
		["signed", signed],
		["autographed", signed],
		["autograph", signed],
		["RSD", other],
		["record store day", other]
	] as const) {
		assert.deepEqual(filterRecords(rows, "all", query, "shelf"), [target]);
		assert.deepEqual(
			searchHits(query, index).map(hit => hit.name),
			[target.title]
		);
	}
	assert.doesNotMatch(JSON.stringify(index), /hand-numbered/);
	assert.equal(
		searchHits(
			"autographed",
			collectionHits([{ ...record, description: "Unsigned copy" }])
		).length,
		0
	);
});

test("site and shelf match literal titles, public notes and the same edition fields", () => {
	const rows = [
		{ ...record, id: "question", artist: "XXXTENTACION", title: "?" },
		{
			...record,
			id: "other",
			artist: "XXXTENTACION",
			title: "SKINS",
			label: "?"
		},
		{ ...record, id: "double", title: "??" },
		{
			...record,
			id: "rocky",
			title: "Don't Be Dumb",
			description: "Bought on tour in Riga, Latvia."
		},
		{
			...record,
			id: "luche",
			artist: "Luchè",
			title: "Dove Volano Le Aquile",
			description: "Personalised coloured pencils.",
			editionDate: "2021-08-03"
		},
		{
			...record,
			id: "azma",
			title: "Mind Ei Koti",
			artist: "AZMA",
			description: "Autographed gold edition."
		},
		{
			...record,
			id: "unsigned",
			title: "Signed",
			description: "Unsigned copy. Designed in Riga."
		}
	];
	const index = collectionHits(rows);
	for (const [q, ids] of [
		[" ? ", ["question"]],
		["??", ["double"]],
		["!", []],
		["XXXTENTACION ?", ["question"]],
		["Riga tour", ["rocky"]],
		["pencils", ["luche"]],
		["luche 2021-08-03", ["luche"]],
		["signed", ["azma"]],
		["autograph gold", ["azma"]],
		["record", []],
		["rockyjapan", []],
		["   ", rows.map(r => r.id)]
	] as const) {
		assert.deepEqual(
			filterRecords(rows, "all", q, "shelf").map(r => r.id),
			ids,
			q
		);
		assert.deepEqual(
			searchHits(q, index)
				.filter(hit => hit.kind === "Record")
				.map(hit => hit.href)
				.sort(),
			ids.map(id => "/records/" + id).sort(),
			q
		);
	}
	assert.deepEqual(
		searchHits("?", [
			...index,
			{ kind: "Page", name: "Help?", href: "/help" }
		]).map(h => h.name),
		["?"]
	);
});

test("copies of a release share one link without combining unrelated copy details", () => {
	const blueCopy = {
		...record,
		description: "Blue sleeve",
		copyId: "copy-private",
		privateNote: "Do not publish"
	};
	const index = collectionHits([
		blueCopy,
		{ ...record, description: "Orange insert", copyId: "copy-other" }
	]);
	for (const query of ["blue", "insert", "xyz001"]) {
		assert.deepEqual(
			searchHits(query, index).map(hit => hit.href),
			["/records/album"]
		);
	}
	assert.deepEqual(searchHits("blue insert", index), []);
	assert.doesNotMatch(
		JSON.stringify(index),
		/private|copy-other|do.?not.?publish/i
	);
});

test("structured filters combine with literal titles and public copy notes in both searches", () => {
	const vinyl = {
		...record,
		id: "lp",
		title: "?",
		format: "vinyl" as const,
		year: "2024",
		editionDate: "2026-03-01",
		description: "Autographed in Riga"
	};
	const rows = [
		vinyl,
		{
			...vinyl,
			id: "cd",
			format: "cd" as const,
			description: "Signed. Also on vinyl."
		},
		{
			...vinyl,
			id: "other",
			year: "2016",
			editionDate: "2024",
			title: "Other"
		},
		{ ...vinyl, id: "plain", description: "Unsigned copy" },
		{
			...vinyl,
			id: "unknown",
			year: null,
			description: "Signed. 2024 tour."
		}
	];
	const index = collectionHits(rows);
	index.push({ kind: "Page", name: "Vinyl signed 2024", href: "/example" });
	for (const [q, ids] of [
		["format:vinyl year:2024 signed", ["lp"]],
		["riga FORMAT:Vinyl year:2024 autograph ?", ["lp"]],
		["format:vinyl 2024 signed", ["lp", "other", "unknown"]],
		["signed year:2026", []],
		["format:cd year:2024", ["cd"]],
		["format:mixed", []],
		["format:dvd", []],
		["year:2024 format:vinyl", ["lp", "plain"]],
		["format:cd format:vinyl year:2023 year:2024 signed", ["lp"]]
	] as const) {
		assert.deepEqual(
			filterRecords(rows, "all", q, "shelf").map(r => r.id),
			ids,
			q
		);
		assert.deepEqual(
			searchHits(q, index)
				.map(r => r.href)
				.sort(),
			ids.map(id => "/records/" + id).sort(),
			q
		);
	}
});

test("visible controls can remove just one filter and the remaining shelf round-trips", () => {
	const query = "A$AP  format:vinyl YEAR:2016  year:2024 autographed";
	assert.equal(
		editRecordQuery(query, "format"),
		"A$AP YEAR:2016 year:2024 autographed"
	);
	assert.equal(
		editRecordQuery(query, "signed"),
		"A$AP format:vinyl YEAR:2016 year:2024"
	);
	const updated = editRecordQuery(query, "year", "year:2015");
	assert.equal(updated, "A$AP format:vinyl autographed year:2015");
	assert.deepEqual(parseRecordQuery(updated), {
		words: ["A$AP"],
		year: "2015",
		format: "vinyl",
		signed: true
	});
	const chosen = readFilters(
		new URLSearchParams({
			format: "cd",
			q: updated,
			view: "list",
			sort: "artist"
		})
	);
	assert.equal(chosen.format, "all");
	assert.deepEqual(
		readFilters(new URL(shelfPath(chosen), SITE_URL).searchParams),
		chosen
	);
});
