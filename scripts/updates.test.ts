import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAudit } from "../src/lib/buildReport";
import {
	countPlot,
	formatShares,
	count,
	parseCountHistory
} from "../src/lib/collectionHistory";
import {
	poem,
	firstPost,
	posts,
	postDate,
	postTime
} from "../src/data/writing";
import sitemap from "../src/app/sitemap";
import { SITE_URL } from "../src/lib/site";

test("the timeline preserves same-day additions and removals and projects only aggregates", () => {
	const a = { at: 100, cd: 129, vinyl: 26, mixed: 0, privateId: "private" };
	const points = parseCountHistory([
		a,
		{ ...a, at: 110, cd: 130 },
		{ ...a, at: 120, cd: 129 },
		{ ...a, at: 130, vinyl: 25 }
	]);
	assert.deepEqual(
		points.map(p => count(p, "all")),
		[155, 156, 155, 154]
	);
	assert.doesNotMatch(JSON.stringify(points), /private/);
	assert.equal(count(points[0], "vinyl"), 26);
	const chart = countPlot(points, "cd", 140);
	assert.deepEqual(
		chart.locations.map(p => p.x),
		[0, 250, 500, 750]
	);
	assert.match(chart.path, /H250V\d+H500V/);
	assert.doesNotMatch(
		countPlot([points[0]], "mixed", 100).path,
		/NaN|Infinity/
	);
	assert.doesNotMatch(countPlot(points, "all", 100).path, /NaN|Infinity/);
});
test("reject unavailable and invalid histories without turning failures into empty shelves", () => {
	const p = { at: 100, cd: 0, vinyl: 0, mixed: 0 };
	for (const value of [
		null,
		[],
		[null],
		[{ ...p, cd: -1 }],
		[{ ...p, cd: "3" }],
		[p, { ...p, at: 90 }],
		[{ ...p, at: Infinity }]
	])
		assert.throws(() => parseCountHistory(value));
});
test("only complete CI summaries with valid scores can be displayed", () => {
	const valid = "site-quality-117-98-99-100-100-96-98-100-100";
	const date = "2026-12-16T16:30:00Z";
	const report = parseAudit(valid, 100, date);
	assert.deepEqual(report?.desktop, [96, 98, 100, 100]);
	assert.deepEqual(report?.mobile, [98, 99, 100, 100]);
	assert.equal(report?.tests, 117);
	assert.equal(report?.date, "2026-12-16");
	for (const bad of [
		"site-quality",
		valid + "-1",
		valid.replace("-98", "-101")
	])
		assert.equal(parseAudit(bad, 100, date), null);
});
test("each post and walkthrough is indexed while the poem stays inline", () => {
	const urls = sitemap().map(item => item.url);
	for (const path of [
		...posts.map(post => post.path),
		"/blog",
		"/colophon",
		"/network"
	]) {
		assert.ok(urls.includes(SITE_URL + path));
	}
	assert.ok(!urls.some(url => /poetic-justice|tell-your-mother/.test(url)));
	assert.deepEqual(
		poem.stanzas.map(s => s.length),
		[2, 6, 3, 5]
	);
});

test("the selected point determines the format split, including mixed or empty shelves", () => {
	const p = { at: 1, cd: 129, vinyl: 26, mixed: 0 };
	assert.deepEqual(
		formatShares(p).map(part => part.share.toFixed(1)),
		["83.2", "16.8"]
	);
	assert.deepEqual(formatShares({ ...p, cd: 0, vinyl: 0 }), []);
	assert.deepEqual(formatShares({ ...p, cd: 1, vinyl: 2, mixed: 1 }), [
		{ key: "cd", start: 0, share: 25 },
		{ key: "vinyl", start: 25, share: 50 },
		{ key: "mixed", start: 75, share: 25 }
	]);
});
test("the post keeps the original publishing time and shows edits in Tallinn time", () => {
	assert.ok(Date.parse(firstPost.updated) > Date.parse(firstPost.published));
	assert.equal(postDate(firstPost.published), "16 Dec 2026");
	assert.match(postTime(firstPost.published), /^19:22 /);
	assert.match(postTime("2026-07-14T05:30:00Z"), /^08:30 /);
});
