import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DigitalArtViewer } from "../src/components/art/DigitalArtViewer";
import {
	artworkHash,
	fullView,
	hexColour,
	resolveArtwork,
	sourcePixel,
	viewTransform
} from "../src/lib/artwork";

const detail = {
	id: "centre",
	label: "Centre",
	left: 0.25,
	top: 0.25,
	size: 0.5
};
const work = {
	image: { src: "/artwork.abc123.webp", width: 2048, height: 2048 },
	alt: "Test artwork",
	fileName: "artwork.webp",
	bytes: 148044,
	details: [detail],
	palette: ["#FFF0A1"]
};

test("an artwork link survives reordering and only selects a known detail", () => {
	const works = [{ ...work, fileName: "another.webp", details: [] }, work];
	const hash = artworkHash(work, detail);
	assert.equal(hash, "#artwork/centre");
	assert.deepEqual(resolveArtwork(works, hash), { index: 1, view: detail });
	for (const url of ["#artwork", "#artwork/missing", hash + "/extra"]) {
		assert.deepEqual(resolveArtwork(works, url), {
			index: 1,
			view: fullView
		});
	}
	for (const hash of ["", "#missing/centre", "#another/centre"]) {
		assert.deepEqual(resolveArtwork(works, hash), {
			index: 0,
			view: fullView
		});
	}
});

test("zoom and colour sampling use the original pixel grid", () => {
	assert.equal(viewTransform(detail), "scale(2) translate(-25%, -25%)");
	assert.equal(sourcePixel(0, 2048), 0);
	assert.equal(sourcePixel(1, 2048), 2047);
	assert.equal(sourcePixel(detail.left + 0.5 * detail.size, 2048), 1024);
	assert.equal(
		hexColour(new Uint8ClampedArray([0, 10, 255, 255])),
		"#000AFF"
	);
});

test("the initial document links to the unchanged image and offers a named download", () => {
	const html = renderToStaticMarkup(
		createElement(DigitalArtViewer, { works: [work] })
	);
	assert.match(html, /href="\/artwork.abc123.webp" download="artwork.webp"/);
	assert.match(html, /href="#artwork\/centre"/);
	assert.match(html, /2048 × 2048 px/);
	assert.match(html, /148 KB/);
	assert.match(html, /Copy #FFF0A1/);
	assert.doesNotMatch(html, /_next\/image/);
});
