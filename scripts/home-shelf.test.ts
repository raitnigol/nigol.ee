import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { collectionPreview } from "../src/lib/collectionPreview";
import { parsePublishedRecords } from "../src/lib/publishedRecord";

const record = {
	id: "album",
	artist: "Artist",
	title: "Title",
	format: "cd" as const,
	copyId: "copy-1",
	image: "/front.webp",
	sortOrder: 1
};

test("the shelf counts public copies but only shows the last four distinct releases with covers", () => {
	const rows = parsePublishedRecords(
		[
			{
				...record,
				id: "latest",
				format: "vinyl",
				copyId: "copy-2",
				sortOrder: 6,
				notes: "private"
			},
			{
				...record,
				id: "other-copy",
				collectionId: "latest",
				copyId: "copy-3",
				sortOrder: 5
			},
			{
				...record,
				id: "empty",
				copyId: "copy-4",
				image: "/covers/placeholder.jpg",
				sortOrder: 7
			},
			{
				...record,
				id: "draft",
				copyId: "copy-5",
				published: false,
				sortOrder: 8
			},
			...Array.from({ length: 4 }, (_, i) => ({
				...record,
				id: "cd-" + i,
				title: "Record " + i,
				copyId: "disc-" + i,
				sortOrder: i
			}))
		],
		String
	);
	const { counts, covers } = collectionPreview(rows);
	assert.deepEqual(counts, { cd: 6, vinyl: 1, mixed: 0 });
	assert.deepEqual(
		covers.map(c => c.id),
		["latest", "cd-3", "cd-2", "cd-1"]
	);
	assert.deepEqual(Object.keys(covers[0]).sort(), [
		"artist",
		"format",
		"id",
		"image",
		"title"
	]);
	assert.deepEqual(collectionPreview([]), {
		counts: { cd: 0, vinyl: 0, mixed: 0 },
		covers: []
	});
});

test("Plinth opens at the entrance or a particular Spotify match, without losing catalogue links", async () => {
	process.env.NEXT_PUBLIC_PLINTH_SHELVES = "1";
	const { HomeProfile } = await import("../src/components/HomeProfile");
	const { ShelfMatches } = await import("../src/components/Spotify");
	const { plinthHref, isPlinthTarget } = await import(
		"../src/lib/plinthLink"
	);
	const html = renderToStaticMarkup(createElement(HomeProfile));
	assert.match(html, /href="\/physical-media\?shelf=~"/);
	assert.match(html, /href="\/physical-media"/);
	assert.ok(!html.includes("<iframe"));
	const single = renderToStaticMarkup(
		createElement(ShelfMatches, { copies: [record] })
	);
	assert.match(single, /Find it on my shelf/);
	assert.match(single, /href="\/physical-media\?shelf=copy-1"/);
	assert.match(single, /href="\/physical-media#record=copy-1"/);
	const multiple = renderToStaticMarkup(
		createElement(ShelfMatches, {
			copies: [
				record,
				{ ...record, copyId: "copy_2" },
				{ ...record, copyId: "box", format: "mixed" }
			]
		})
	);
	assert.match(multiple, /CD \(copy 1\)/);
	assert.match(multiple, /CD \(copy 2\)/);
	assert.match(multiple, /shelf=copy_2/);
	assert.match(multiple, /#record=box/);
	assert.doesNotMatch(multiple, /shelf=box/);
	assert.equal(
		renderToStaticMarkup(createElement(ShelfMatches, { copies: [] })),
		""
	);
	assert.equal(isPlinthTarget("~"), true);
	for (const copyId of ["", "a&b", "~", "x".repeat(257)]) {
		assert.equal(plinthHref({ ...record, copyId }), null);
	}
});

test("the homepage groups CD and vinyl editions even when their source IDs differ", () => {
	const rows = parsePublishedRecords(
		[
			record,
			{
				...record,
				id: "new",
				copyId: "new",
				format: "vinyl",
				title: "TITLE",
				sortOrder: 2
			}
		],
		String
	);
	const { counts, covers } = collectionPreview(rows);
	assert.equal(covers.length, 1);
	assert.equal(covers[0].id, "new");
	assert.deepEqual(counts, { cd: 1, vinyl: 1, mixed: 0 });
});
