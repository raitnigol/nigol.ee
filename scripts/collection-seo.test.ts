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
	assert.deepEqual(robots().sitemap, [
		origin + "/sitemap.xml",
		origin + "/records/sitemap.xml"
	]);
	const path = recordPath("cd / #1?");
	assert.equal(path, "/records/cd%20%2F%20%231%3F");
	const metadata = pageMetadata("Test", "A release", path);
	assert.equal(metadata.alternates?.canonical, origin + path);
	assert.equal(metadata.openGraph?.url, origin + path);
});

test("the collection, index and release use the collection preview on both networks", () => {
	for (const path of ["/physical-media", "/records", recordPath("sample")]) {
		const metadata = pageMetadata("Test", "A release", path);
		const image = {
			url: "https://www.nigol.ee/collection.png",
			alt: "Rait Nigol’s CD and vinyl collection with a record and a compact disc"
		};
		assert.deepEqual(metadata.openGraph?.images, [
			{ ...image, width: 1200, height: 630 }
		]);
		assert.deepEqual(metadata.twitter?.images, [image]);
	}
	assert.deepEqual(pageMetadata("Home", "Welcome", "/").openGraph?.images, [
		{
			url: "https://www.nigol.ee/profile.png",
			alt: "Rait Nigol, CISO & System Administrator at the Estonian Internet Foundation, with the blue Plinth record sleeve",
			width: 1200,
			height: 630
		}
	]);
});
