import { test } from "node:test";
import assert from "node:assert/strict";
import {
	milestones,
	periodChanges,
	shelfStats
} from "../src/lib/collectionInsights";
import { count } from "../src/lib/collectionHistory";

const point = (time: string, cd: number, vinyl = 26) => ({
	at: Date.parse(time),
	cd,
	vinyl,
	mixed: 0
});
const baseline = point("2026-12-16T17:22:45.088Z", 129);
test("the first count of 155 is not a date for earlier milestones", () => {
	assert.equal(count(baseline, "all"), 155);
	assert.deepEqual(milestones([baseline], "all"), [
		{ at: baseline.at, threshold: 0, observed: 155 }
	]);
	const points = [
		baseline,
		point("2026-12-17", 150),
		point("2026-12-18", 140),
		point("2026-12-19", 150)
	];
	assert.deepEqual(
		milestones(points, "all").map(x => x.threshold),
		[175, 0]
	);
	assert.deepEqual(
		milestones(points, "vinyl").map(x => x.observed),
		[26]
	);
	assert.deepEqual(milestones([], "all"), []);
});
test("Tallinn months and years carry the prior close, including changes at midnight", () => {
	const points = [
		baseline,
		point("2026-12-31T21:59Z", 130),
		point("2026-12-31T22:00Z", 131),
		point("2027-01-03", 128),
		point("2027-01-31T22:00Z", 128, 27)
	];
	const asOf = Date.parse("2027-03-16");
	assert.deepEqual(
		periodChanges(points, asOf, "all", "month").map(r => [
			r.key,
			r.opening,
			r.closing
		]),
		[
			["2027-03", 155, 155],
			["2027-02", 154, 155],
			["2027-01", 156, 154],
			["2026-12", 155, 156]
		]
	);
	assert.deepEqual(
		periodChanges(points, asOf, "cd", "year").map(r => [
			r.key,
			r.opening,
			r.closing
		]),
		[
			["2027", 130, 128],
			["2026", 129, 130]
		]
	);
	assert.deepEqual(periodChanges([], asOf, "all", "year"), []);
});
test("titles, editions, copies and credits have distinct denominators and unknowns", () => {
	const lp = {
		artist: "A & B",
		id: "eu",
		title: "Ocean Blvd",
		copyId: "one",
		format: "vinyl" as const,
		year: "2023",
		country: "Europe",
		editionConfirmed: true
	};
	const records = [
		lp,
		{ ...lp, copyId: "two" },
		lp,
		{
			...lp,
			copyId: "three",
			id: "world",
			title: "OCEAN BLVD",
			country: "USA & Europe"
		},
		{
			...lp,
			copyId: "four",
			id: "digital",
			year: null,
			country: "US",
			editionConfirmed: false,
			format: "cd" as const
		},
		{
			...lp,
			copyId: "five",
			id: "new",
			year: "unknown",
			country: null,
			artist: "B"
		}
	];
	const result = shelfStats(records, "all");
	assert.deepEqual(
		[result.copies, result.titles, result.editions, result.artists.length],
		[5, 2, 4, 2]
	);
	assert.deepEqual([result.confirmed, result.known, result.dated], [3, 2, 3]);
	assert.deepEqual(result.artists[0], { artist: "A & B", count: 4 });
	assert.deepEqual(result.territories, [
		{ label: "Europe", value: 1 },
		{ label: "USA & Europe", value: 1 }
	]);
	assert.deepEqual(result.decades, [{ label: "2020s", value: 3 }]);
	assert.equal(shelfStats(records, "cd").known, 0);
	assert.equal(shelfStats(records, "vinyl").copies, 4);
	assert.equal(shelfStats([], "all").editions, 0);
});
