import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PressingDetails } from "../src/components/collection/PressingDetails";
import {
	trackGroups,
	pressingLabel
} from "../src/components/collection/pressingLabels";
import type { PressingArchive } from "../src/lib/pressingArchive";

const listing: PressingArchive = {
	releaseId: "123",
	genres: [],
	styles: [],
	tracks: [
		{ position: "A1", title: "A8" },
		{
			position: "A8",
			title: "Test",
			heading: "Bonus Track",
			featuring: "Guest",
			duration: "2:22"
		},
		{ position: "B9", title: "Last" }
	],
	identifiers: [],
	manufacturing: []
};

test("tracklist opens only for an exact position and omits unavailable pressing data", () => {
	const render = (query?: string) =>
		renderToStaticMarkup(
			createElement(PressingDetails, {
				details: listing,
				format: "vinyl",
				query
			})
		);
	const hit = render("A8");
	assert.match(hit, /<details id="tracklist" open/);
	assert.match(hit, /data-position="A8" data-match="true"/);
	assert.equal(hit.match(/data-match/g)?.length, 1);
	assert.match(hit, /feat\. Guest/);
	assert.match(hit, /2:22/);
	assert.doesNotMatch(hit, /id="pressing"/);
	for (const query of [undefined, "8", "Test"]) {
		assert.doesNotMatch(render(query), /<details[^>]+ open|data-match/);
	}
});

test("disc and side groups respect source positions, including split tracks", () => {
	const groups = (positions: string[]) =>
		trackGroups(
			positions.map(position => ({ position, title: "Track" })),
			"et"
		).map(({ label, tracks }) => [label, tracks.map(t => t.position)]);
	assert.deepEqual(groups(["AI", "AII", "B8", "C"]), [
		["A-pool", ["AI", "AII"]],
		["B-pool", ["B8"]],
		["C-pool", ["C"]]
	]);
	assert.deepEqual(groups(["1-01", "1-02", "2-1"]), [
		["1. plaat", ["1-01", "1-02"]],
		["2. plaat", ["2-1"]]
	]);
	assert.deepEqual(groups(["1", "9a", "16.1", "16.2", "Video1"]), [
		["", ["1", "9a", "16.1", "16.2", "Video1"]]
	]);
});

test("release variants retain their own inscriptions and include a CD guide", () => {
	const details: PressingArchive = {
		...listing,
		tracks: [],
		manufacturing: [{ role: "Pressed By", name: "Factory" }],
		identifiers: [
			{
				type: "Matrix / Runout",
				value: "A & B",
				description: "Variant 1"
			},
			{ type: "Matrix / Runout", value: "CDE", description: "Variant 2" },
			{
				type: "Mould SID Code",
				value: "IFPI 1234",
				description: "Variant 1"
			}
		]
	};
	const render = (format: "cd" | "vinyl") =>
		renderToStaticMarkup(
			createElement(PressingDetails, { details, format })
		);
	const cd = render("cd");
	assert.match(cd, /Discogs #123/);
	assert.match(cd, /Markings on individual copies may differ/);
	assert.match(
		cd,
		/Factory.*Variant 1.*A &amp; B.*IFPI 1234.*Variant 2.*CDE/
	);
	assert.match(cd, /cd-matrix-codes-guide#disc-map/);
	assert.doesNotMatch(render("vinyl"), /cd-matrix-codes-guide/);
	assert.equal(
		pressingLabel("Disc Two, Variant 2, 3", "et"),
		"2. plaat, Variandid 2, 3"
	);
	assert.equal(pressingLabel("Runout Side D", "et"), "D-pool");
	assert.equal(pressingLabel("Mould SID Code", "et"), "Mould SID-kood");
	assert.equal(pressingLabel("Unknown", "et"), "Unknown");
});
