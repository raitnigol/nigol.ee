import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HomeDetails, HomeProfile } from "../src/components/HomeProfile";
import Spotify from "../src/components/Spotify";
import { HomeTerminals } from "../src/components/HomeTerminals";
import { copypastas } from "../src/data/copypastas";
import { pickCopypasta } from "../src/lib/copypasta";
import { socials } from "../src/data/socials";

test("the initial profile includes the name, collection and all eight labelled profiles", () => {
	const html = renderToStaticMarkup(createElement(HomeProfile));
	assert.match(html, /<h1>Rait Nigol<\/h1>/);
	assert.match(html, /href="\/physical-media"/);
	assert.equal(new Set(socials.map(p => p.url)).size, 8);
	assert.equal(
		socials.find(p => p.icon === "vinted")?.url,
		"https://www.vinted.ee/member/3166747663"
	);
	for (const { name, url } of socials) {
		const link = html.split('href="' + url + '"')[1]?.split("</a>")[0];
		assert.ok(link?.includes(">" + name + "<"), name);
	}
});

test("profile and terminal shortcuts target sections in the initial document", () => {
	const html = [HomeProfile, HomeDetails, Spotify, HomeTerminals]
		.map(component => renderToStaticMarkup(createElement(component)))
		.join("");
	const targets = [...html.matchAll(/href="#([^"]+)"/g)].map(
		match => match[1]
	);
	const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
	for (const section of ["work", "about", "music"]) {
		assert.ok(targets.includes(section));
	}
	for (const target of targets) {
		assert.equal(ids.filter(id => id === target).length, 1, target);
	}
});

test("the contact action and full cowsay entry are rendered without a click", () => {
	const profile = renderToStaticMarkup(createElement(HomeProfile));
	assert.match(profile, /Connect on /);
	const html = renderToStaticMarkup(createElement(HomeTerminals));
	assert.match(
		html,
		/<button[^>]+aria-controls="cow-output"[^>]*>cowsay --random/
	);
	const output = html.match(/<pre[^>]*>([\s\S]+?)<\/pre>/)?.[1];
	assert.ok(output?.includes("GNU/Linux"));
	assert.ok(output.includes("kernel"));
	assert.doesNotMatch(html, />Reset<\/button>/);
});

test("the original copypastas rotate without consecutive repeats", () => {
	assert.ok(copypastas.length >= 12);
	assert.equal(
		new Set(copypastas.map(entry => entry.id)).size,
		copypastas.length
	);
	for (const entry of copypastas) {
		assert.notEqual(pickCopypasta(copypastas, entry.id).id, entry.id);
	}
});
