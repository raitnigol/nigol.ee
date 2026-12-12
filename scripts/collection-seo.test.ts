import assert from "node:assert/strict";
import { test } from "node:test";
import robots from "../src/app/robots";
import sitemap from "../src/app/sitemap";
import { pageMetadata } from "../src/lib/metadata";
import { recordPath } from "../src/lib/recordPath";

test("the collection, index and sitemap advertise the final www host", () => {
	const origin = "https://www.nigol.ee";
	const urls = sitemap().map(item => item.url);
	assert.ok(urls.includes(origin + "/physical-media"));
	assert.ok(urls.includes(origin + "/records"));
	assert.ok(urls.every(url => new URL(url).origin === origin));
	assert.equal(robots().sitemap, origin + "/sitemap.xml");
	const path = recordPath("cd / #1?");
	assert.equal(path, "/records/cd%20%2F%20%231%3F");
	const metadata = pageMetadata("Test", "A release", path);
	assert.equal(metadata.alternates?.canonical, origin + path);
	assert.equal(metadata.openGraph?.url, origin + path);
});
