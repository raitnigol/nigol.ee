import test from "node:test";
import assert from "node:assert/strict";
import { copyLabel, rankedShelf } from "../src/lib/rankedShelf";

const track = {
	id: "song",
	name: "Test song",
	artists: "Artist",
	year: "2023",
	url: "",
	image: null,
	album: { id: "the-album", name: "Test album", artists: ["Artist"] }
};
const vinyl = {
	id: "lp",
	copyId: "one",
	artist: "Artist",
	title: "Test album",
	year: "2023",
	format: "vinyl" as const,
	spotifyType: "album",
	spotifyId: "the-album",
	catalogNumber: "123 / 456"
};
const copies = [
	vinyl,
	{ ...vinyl, id: "second-lp", copyId: "two", catalogNumber: "789" },
	{
		...vinyl,
		id: "cd",
		format: "cd" as const,
		copyId: "three",
		catalogNumber: null
	}
];

test("one track on two pressings and one CD counts once and links all three copies", () => {
	const result = rankedShelf([...copies, vinyl], [track, track]);
	assert.equal(result.total, 1);
	assert.equal(result.confirmed.length, 1);
	assert.equal(result.possible.length, 0);
	assert.deepEqual(result.confirmed[0].copies, copies);
	assert.deepEqual(
		copies.map((_, i) => copyLabel(copies, i)),
		[" 123", " 789", ""]
	);
	assert.equal(copyLabel([vinyl, { ...vinyl, copyId: "two" }], 1), " #2");
});
test("metadata-only matches stay separate, including alongside a verified copy", () => {
	const alt = { ...copies[1], spotifyId: "different" };
	const related = rankedShelf([vinyl, alt], [track]);
	assert.deepEqual(related.confirmed[0].copies, [vinyl]);
	assert.deepEqual(related.possible[0].copies, [alt]);
	const missing = rankedShelf([alt], [track]);
	assert.equal(missing.confirmed.length, 0);
	assert.equal(missing.possible.length, 1);
});
test("rankings retain order and ignore missing, withdrawn and ambiguous matches", () => {
	const other = {
		...track,
		id: "other",
		album: { id: null, name: "Test album", artists: ["Various Artists"] }
	};
	const result = rankedShelf(copies, [
		other,
		{ ...track, id: "empty", album: undefined },
		track
	]);
	assert.equal(result.total, 3);
	assert.equal(result.confirmed[0].rank, 3);
	assert.equal(result.possible.length, 0);
	assert.deepEqual(rankedShelf([], [track]), {
		confirmed: [],
		possible: [],
		total: 1
	});
});
