import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFilters, shelfPath, setFilters } from "../src/lib/catalogue";
import { toneOf, wallRecords } from "../src/lib/coverColours";
import sharp from "sharp";
import { coverRank, sampleCover } from "../src/lib/sampleCover";
import catalogue from "../data/generated/publishedCollection.json";
import index from "../data/generated/coverRanks.json";

test("the spectrum follows public artwork and handles muted, missing and changed covers", () => {
	const colour = (...rgb: number[]) =>
		toneOf({ coverRank: coverRank(Uint8Array.from(rgb)) });
	assert.equal(colour(255, 0, 0), "red");
	assert.equal(colour(255, 60, 162), "pink");
	assert.equal(colour(10, 220, 10), "green");
	assert.equal(colour(130, 100, 255), "purple");
	assert.equal(colour(8, 10, 9), "dark");
	assert.equal(colour(241, 246, 242), "light");
	assert.equal(colour(0, 0, 0, 0, 200, 40, 0, 180, 30), "green");
	const map = new Map(Object.entries(index));
	for (const { image } of catalogue)
		assert.notEqual(
			toneOf({
				coverRank: map.get(
					createHash("sha256")
						.update(image)
						.digest("hex")
						.slice(0, 24)
				)
			}),
			"unknown"
		);
	assert.equal(toneOf({}), "unknown");
});

test("stable wall order respects a chosen sort and separates unclassified covers", () => {
	const list = [
		{ coverRank: 6183 },
		{ coverRank: 3022 },
		{},
		{ coverRank: 6050 },
		{ coverRank: 6050 }
	];
	const [pink, green, missing, first, second] = list;
	assert.deepEqual(wallRecords(list, undefined, true), [
		green,
		first,
		second,
		pink,
		missing
	]);
	assert.deepEqual(wallRecords(list, "pink", false), [pink, first, second]);
	assert.deepEqual(wallRecords(list, "unknown", true), [missing]);
	assert.equal(list[0], pink);
});

test("shares a filtered wall and ignores stale or malformed colour values", () => {
	const params = new URLSearchParams(
		"format=cd&q=signed&view=wall&colour=pink&sort=artist"
	);
	const state = readFilters(params);
	assert.equal(state.colour, "pink");
	assert.deepEqual(
		readFilters(
			new URL(shelfPath(state), "https://www.nigol.ee").searchParams
		),
		state
	);
	params.set("colour", "constructor");
	assert.equal(readFilters(params).colour, undefined);
	setFilters(params, { ...state, view: "list" });
	assert(!params.has("colour"));
	params.set("colour", "pink");
	assert.equal(readFilters(params).colour, undefined);
});

test("the live sampler ranks image bytes the same way as the offline index", async () => {
	const png = await sharp({
		create: { width: 50, height: 50, channels: 3, background: "#00ff00" }
	})
		.png()
		.toBuffer();
	assert.equal(
		await sampleCover(png),
		coverRank(Uint8Array.from([0, 255, 0]))
	);
	await assert.rejects(sampleCover(Buffer.from("invalid artwork")));
});
