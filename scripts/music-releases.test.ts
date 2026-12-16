import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import artistMeta from "../data/generated/spotifyArtistsMeta.json";
import PohhuSection from "../src/components/PohhuSection";
import { physicalReleases, releasePath } from "../src/data/pohhu";

test("the collective credits the artists and physical runs outside the introduction", () => {
	const html = renderToStaticMarkup(
		createElement(PohhuSection, { artistMeta })
	);
	const intro = html.split("</header>")[0];
	assert.match(intro, /will take over the world/);
	assert.doesNotMatch(
		intro,
		/12 LIITRIT|open\.spotify\.com|\/music\/releases\//
	);
	assert.match(html, /first release we helped fund/);
	const editions = html.split('<li class="collective-release">').slice(1);
	assert.equal(editions.length, physicalReleases.length);
	for (const [index, release] of physicalReleases.entries()) {
		const card = editions[index].split("</li>")[0];
		for (const value of [
			release.title,
			release.artists.join(", "),
			String(release.releaseYear),
			release.pressRun,
			releasePath(release),
			release.spotifyUrl
		])
			assert.ok(card.includes(value), value);
	}
});

test("Kevilnius has a personal Spotify link even if the cached profile is missing", () => {
	const html = renderToStaticMarkup(
		createElement(PohhuSection, {
			artistMeta: { ...artistMeta, artists: {} }
		})
	);
	assert.match(
		html,
		/href="https:\/\/open\.spotify\.com\/artist\/[^"]+">Listen to Kevilnius on Spotify<\/a>/
	);
	assert.doesNotMatch(html, /Kevilnius ×|open\.spotify\.com\/playlist\//);
});
