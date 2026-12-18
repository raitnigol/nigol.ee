import assert from "node:assert/strict";
import { test } from "node:test";
import { parse } from "next/dist/compiled/node-html-parser";
import {
	isRelease,
	languageErrors,
	matchesSearch,
	pagePlan,
	sitemapPaths,
	validShareImage
} from "../quality/health-pages.mjs";

const core = ["/", "/et", "/records/artists", "/et/records/artists"];
const artist = "/records/artists/Mobb%20Deep";
const shelf = "/records/shelves/mobb-deep";
const records = ["/records/first", "/records/second", artist, shelf];
const et = records.map(p => "/et" + p);

test("Every page in both languages is visited each week, including new artists and records", () => {
	const plan = pagePlan(core, records, et, 0);
	const next = pagePlan(core, records, et, 7 * 86400000);
	assert.deepEqual(plan.issues, []);
	assert.deepEqual([...plan.pages], [...core, ...records, ...et]);
	assert.deepEqual(next.pages, plan.pages);
	assert.equal([...plan.pages].filter(isRelease).length, 4);
	for (const prefix of ["", "/et"]) {
		assert.equal(plan.fetchCard(prefix + "/records/first"), true);
		assert.equal(plan.fetchCard(prefix + "/records/second"), false);
		assert.equal(next.fetchCard(prefix + "/records/second"), true);
		assert.equal(plan.fetchCard(prefix + artist), true);
		assert.equal(plan.fetchCard(prefix + shelf), true);
	}
	const added = pagePlan(
		core,
		[...records, "/records/new"],
		[...et, "/et/records/new"]
	);
	assert.equal(added.pages.size, plan.pages.size + 2);
});

test("Duplicates, missing language partners and a catalogue missing all releases fail coverage", () => {
	const bad = pagePlan(["/", "/"], records, et.slice(1));
	assert.deepEqual(bad.issues, [
		"Duplicate sitemap URLs",
		"Unpaired record URLs",
		"Unpaired main URLs"
	]);
	assert.ok(pagePlan(core, [artist], ["/et" + artist]).issues.length);
});

test("The sitemap reader retains encoded names and rejects unsafe or incomplete targets", () => {
	const xml = (href: string) =>
		"<urlset><url><loc>" + href + "</loc></url></urlset>";
	assert.deepEqual(sitemapPaths(xml("https://www.nigol.ee" + artist)), [
		artist
	]);
	for (const target of [
		"http://www.nigol.ee/",
		"https://other.example/",
		"https://user@www.nigol.ee/",
		"https://www.nigol.ee//other.example/",
		"https://www.nigol.ee/records?private=1",
		"https://www.nigol.ee/records#fragment"
	])
		assert.throws(() => sitemapPaths(xml(target)));
	assert.throws(() => sitemapPaths("<urlset><url></url></urlset>"));
});

test("Each search locale must include every artist, shelf and release with the right copy count", () => {
	const index = [
		{ kind: "Record", href: records[0], copies: [{}, {}] },
		{ kind: "Record", href: records[1], copies: [{}] },
		{ kind: "Artist", href: artist },
		{ kind: "Page", href: shelf }
	];
	assert.ok(matchesSearch(index, records, 3));
	assert.ok(matchesSearch(index, et, 3));
	assert.equal(matchesSearch(index, et, 2), false);
	assert.equal(
		matchesSearch(
			index.filter(i => i.href !== artist),
			et,
			3
		),
		false
	);
	assert.equal(matchesSearch([...index, index[0]], records, 3), false);
	assert.equal(matchesSearch(index.slice(0, -1), records, 3), false);
});

test("Page language, canonical URL and all three alternate links must match the route", () => {
	const html =
		'<html lang="et"><head>' +
		'<link rel="canonical" href="https://www.nigol.ee/et">' +
		'<link rel="alternate" hrefLang="en" href="https://www.nigol.ee">' +
		'<link rel="alternate" hrefLang="et" href="https://www.nigol.ee/et">' +
		'<link rel="alternate" hrefLang="x-default" href="https://www.nigol.ee/">' +
		"</head></html>";
	assert.deepEqual(languageErrors(parse(html), "/et"), []);
	assert.deepEqual(languageErrors(parse(html), "/"), [
		"Incorrect page language",
		"Incorrect canonical URL"
	]);
	assert.deepEqual(
		languageErrors(parse(html.replace("x-default", "fr")), "/et"),
		["Incorrect x-default alternate"]
	);
});

test("Remote social artwork is limited to approved covers on artist summaries", () => {
	for (const host of ["i.scdn.co", "i.discogs.com", "coverartarchive.org"]) {
		const url = "https://" + host + "/cover";
		assert.ok(validShareImage(url, artist, false));
		assert.ok(validShareImage(url, "/et" + artist, false));
		assert.equal(validShareImage(url, artist, true), false);
		assert.equal(validShareImage(url, "/records/first", false), false);
	}
	assert.ok(
		validShareImage("https://www.nigol.ee/collection.png", artist, true)
	);
	for (const url of [
		"https://github.com/image",
		"http://i.scdn.co/cover",
		"https://i.scdn.co.example/",
		"https://user@i.scdn.co/",
		"not a URL"
	])
		assert.equal(validShareImage(url, artist, false), false);
});
