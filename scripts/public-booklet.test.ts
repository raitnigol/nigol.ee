import { strict as assert } from "node:assert";
import { test } from "node:test";
import { GET } from "../src/app/api/shelves/booklet/route";

test("booklet proxy checks its gates and pins every page to an approved revision", async t => {
	const old = { ...process.env };
	const oldFetch = globalThis.fetch;
	t.after(() => { process.env = old; globalThis.fetch = oldFetch; });
	const origin = "https://plinth-listening-deck.nixol.chatgpt.site";
	const request = (query = "copy=x", site = origin) => GET(new Request("https://www.nigol.ee/api/shelves/booklet?" + query, {
		headers: { Origin: site, Cookie: "not-forwarded", Authorization: "not-forwarded" }
	}));
	const revision = crypto.randomUUID();
	const pages = [{ width: 1200, height: 1180 }];
	const output = { schemaVersion: 1, copyId: "x", revision, pages };
	const base = "https://pohhuy-record-room.nixol.chatgpt.site/api/packaging/v1/x/booklet";
	let next = () => Response.json({ ...output, notes: "private", pages: [{ ...pages[0], source: "private" }] });
	const urls: string[] = [];
	globalThis.fetch = async (url, opts) => {
		urls.push(String(url));
		assert.equal(opts?.cache, "no-store");
		assert.equal(opts?.redirect, "error");
		const h = new Headers(opts?.headers);
		assert.equal(h.get("Cookie"), null);
		assert.equal(h.get("Authorization"), null);
		assert.equal(h.get("OAI-Sites-Authorization"), "Bearer test-token");
		return next();
	};
	process.env.PLINTH_SHELVES_ENABLED = "1";
	process.env.PLINTH_ORIGIN = origin;
	process.env.RECORD_ROOM_READ_TOKEN = "test-token";
	process.env.PLINTH_PACKAGING_ENABLED = "0";
	assert.equal((await request()).status, 404);
	process.env.PLINTH_PACKAGING_ENABLED = "1";
	const key = "copy=x&revision=" + revision + "&page=";
	for (const query of ["", "copy=..", "copy=x&copy=x", "copy=x&path=foo", key+"0", key+"65", key+"1&extra=1"]) {
		assert.equal((await request(query)).status, 404);
	}
	assert.equal(urls.length, 0);
	const manifest = await request();
	assert.equal(manifest.headers.get("Access-Control-Allow-Origin"), origin);
	assert.match(manifest.headers.get("cache-control")!, /no-store/);
	assert.deepEqual(await manifest.json(), output);
	next = () => new Response("pixels", { headers: { "content-type": "image/webp" } });
	const page = await request(key+"1", "https://another.example");
	assert.equal(page.headers.get("Access-Control-Allow-Origin"), null);
	assert.equal(await page.text(), "pixels");
	assert.deepEqual(urls, [base, base+"/"+revision+"/1"]);
	next = () => Response.json({ ...output, copyId: "wrong" });
	assert.equal((await request()).status, 404);
	next = () => Response.json({ ...output, pages: Array(65).fill(pages[0]) });
	assert.equal((await request()).status, 404);
	next = () => new Response("withdrawn", { status: 404 });
	assert.equal((await request(key+"1")).status, 404);
	next = () => new Response("private");
	assert.equal((await request(key+"1")).status, 404);
});
