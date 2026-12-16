import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ListeningHistoryCharts } from "../src/components/ListeningHistoryCharts";
import type { ListeningHistory } from "../src/lib/listeningHistory";

const track = {
	id: "song",
	name: "Song",
	artists: "Artist",
	year: "2010",
	image: null,
	url: "https://open.spotify.com/track/song"
};
const artist = {
	id: "artist",
	name: "Artist",
	image: null,
	url: "https://open.spotify.com/artist/artist"
};
const history: ListeningHistory = {
	genres: { short: ["cloud rap", "city pop"], medium: [], long: [] },
	tracks: {
		short: [track, { ...track, id: "another", url: track.url + "2" }],
		medium: [track],
		long: [track]
	},
	artists: [artist]
};

function render(data: ListeningHistory | null) {
	return renderToStaticMarkup(
		createElement(ListeningHistoryCharts, {
			history: data,
			recovery: { retry() {}, pending: false }
		})
	);
}

test("the genre sentence follows the current range and handles short lists", () => {
	for (const [short, list] of [
		[["rap"], "rap"],
		[["cloud rap", "city pop"], "cloud rap and city pop"],
		[["rap", "pop", "house"], "rap, pop, and house"]
	] as const) {
		const text = render({
			...history,
			genres: { ...history.genres, short: [...short] }
		}).replace(/<[^>]+>/g, "");
		assert.ok(
			text.includes(
				`Over the past month, I’ve been listening to ${list}.`
			)
		);
	}
});

test("each Spotify chart ranks its own links in order, even without artwork", () => {
	const html = render(history);
	const rows = html.split('aria-roledescription="carousel"').slice(1);
	assert.equal(rows.length, 4);
	for (const row of rows)
		assert.match(row.replace(/<[^>]+>/g, ""), /Rank 01/);
	assert.match(rows[0].replace(/<[^>]+>/g, ""), /Rank 01Song.*Rank 02Song/);
	assert.ok(rows[0].includes('href="' + track.url + '"'));
	assert.ok(rows[3].includes('href="' + artist.url + '"'));
	assert.ok(!rows[3].includes(track.url));
});

test("loading, no results and unavailable rankings remain distinct", () => {
	assert.doesNotMatch(render(null), /No listening data|Try again/);
	const html = render({
		...history,
		tracks: { ...history.tracks, medium: [], long: [] },
		unavailable: { tracks: ["long"], artists: [] }
	});
	assert.match(html, /No listening data for this period/);
	assert.match(html, /These rankings are temporarily unavailable/);
	assert.equal(html.match(/Try again/g)?.length, 1);
	assert.ok(html.includes(artist.url));
});
