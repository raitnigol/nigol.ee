import { test } from "node:test";
import assert from "node:assert/strict";
import {
	parseRecent,
	publicRecents,
	rememberRecord,
	recentSnapshot,
	recentState,
	setRecent
} from "../src/lib/recentRecords";

test("recent copies require opt-in and stay local, bounded, and unique", t => {
	const saved = new Map<string, string>();
	const win = Object.assign(new EventTarget(), {
		localStorage: {
			getItem: (key: string) => saved.get(key) ?? null,
			setItem: (key: string, data: string) => saved.set(key, data),
			removeItem: (key: string) => saved.delete(key)
		}
	});
	Object.defineProperty(globalThis, "window", {
		value: win,
		configurable: true
	});
	t.after(() => Reflect.deleteProperty(globalThis, "window"));
	rememberRecord("first");
	assert.equal(saved.size, 0);
	setRecent([]);
	for (const id of ["a", "b", "c", "d", "e", "f", "g", "e"])
		rememberRecord(id);
	assert.deepEqual(recentState(recentSnapshot()).ids, [
		"e",
		"g",
		"f",
		"d",
		"c",
		"b"
	]);
	setRecent([]);
	assert.deepEqual(recentState(recentSnapshot()).ids, []);
	setRecent(null);
	rememberRecord("a");
	assert.equal(saved.size, 0);
	Object.defineProperty(win, "localStorage", {
		get() {
			throw Error("blocked");
		}
	});
	setRecent([]);
	rememberRecord("ephemeral");
	assert.deepEqual(recentState(recentSnapshot()), {
		transient: true,
		ids: ["ephemeral"]
	});
	setRecent(null);
	assert.equal(recentState(recentSnapshot()).ids, null);
});

test("bad storage cannot opt visitors in or display a removed record", () => {
	for (const value of [
		"",
		"{}",
		'["a",null]',
		"not-json",
		'["../a"]',
		'["https://example.com"]'
	])
		assert.equal(parseRecent(value), null);
	assert.deepEqual(
		publicRecents(
			[{ copyId: "a" }, { copyId: "b" }],
			["b", "private", "a"]
		),
		[{ copyId: "b" }, { copyId: "a" }]
	);
});
