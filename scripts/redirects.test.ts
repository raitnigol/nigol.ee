import assert from "node:assert/strict";
import { test } from "node:test";
import config from "../next.config.js";

async function redirects(live: boolean) {
	const previous = process.env.RECORD_ROOM_READ_TOKEN;
	try {
		if (live) process.env.RECORD_ROOM_READ_TOKEN = "test-only";
		else delete process.env.RECORD_ROOM_READ_TOKEN;
		const rules = await config.redirects();
		assert.equal(config.skipTrailingSlashRedirect, true);
		assert.deepEqual(rules.at(-1), {
			source: "/:path+/",
			destination: "/:path+",
			permanent: true
		});
		const aliases = rules.slice(0, -1).filter(rule => !rule.has);
		const paths = new Map(aliases.map(r => [r.source, r.destination]));
		assert.equal(paths.size, aliases.length, "duplicate redirect source");
		for (const rule of aliases) {
			assert.equal(rule.permanent, true, rule.source);
			assert(
				!paths.has(rule.destination),
				"redirect chain at " + rule.source
			);
		}
		const apex = rules.filter(rule => rule.has);
		assert.equal(apex.length, paths.size + 1);
		assert.equal(apex.at(-1)?.source, "/:path*");
		assert.equal(new Set(apex.map(r => r.source)).size, apex.length);
		for (const rule of apex) {
			assert.deepEqual(rule.has, [{ type: "host", value: "nigol\\.ee" }]);
			const path = rule.source === "/:path*" ? rule.source : paths.get(rule.source);
			assert(path);
			assert.equal(rule.destination, "https://www.nigol.ee" + path);
			assert.equal(rule.permanent, true);
		}
		return paths;
	} finally {
		if (previous === undefined) delete process.env.RECORD_ROOM_READ_TOKEN;
		else process.env.RECORD_ROOM_READ_TOKEN = previous;
	}
}

test("legacy addresses preserve the language and leave offline pages reachable", async () => {
	const live = await redirects(true);
	const offline = await redirects(false);
	for (const paths of [live, offline]) {
		assert.equal(paths.get("/home"), "/");
		assert.equal(paths.get("/index.html"), "/");
		for (const path of [
			"/$",
			"/&",
			"/poetic-justice/untitled-1",
			"/poetic-justice/[id]"
		])
			assert(!paths.has(path));
	}
	for (const base of ["/records/", "/et/records/"]) {
		for (const name of ["N.W.A", "The Notorious B.I.G"]) {
			const path = base + "artists/" + encodeURIComponent(name);
			assert.equal(live.get(path), path + ".");
			assert.equal(offline.get(path), path + ".");
		}
		const credit = encodeURIComponent("Fugees, Ms. Lauryn Hill, Wyclef Jean");
		for (const [from, to] of [
			["cd-straight-outta-compton", "cd-efil4zaggin"],
			["artists/" + credit, "artists/Fugees"],
			["artists/" + credit.replaceAll("%2C", ","), "artists/Fugees"]
		]) {
			assert.equal(live.get(base + from), base + to);
			assert(!offline.has(base + from));
		}
	}
});
