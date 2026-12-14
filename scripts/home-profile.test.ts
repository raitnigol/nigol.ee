import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HomeDetails, HomeProfile } from "../src/components/HomeProfile";
import { HomeTerminals } from "../src/components/HomeTerminals";
import { socials } from "../src/data/socials";

test("the initial profile includes the name, collection and all seven labelled profiles", () => {
	const html = renderToStaticMarkup(createElement(HomeProfile));
	assert.match(html, /<h1>Rait Nigol<\/h1>/);
	assert.match(html, /href="\/physical-media"/);
	assert.equal(new Set(socials.map(p => p.url)).size, 7);
	for (const { name, url } of socials) {
		const link = html.split('href="' + url + '"')[1]?.split("</a>")[0];
		assert.ok(link?.includes(">" + name + "<"), name);
	}
});

test("profile and terminal shortcuts target sections in the initial document", () => {
	const html = [HomeProfile, HomeDetails, HomeTerminals]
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
