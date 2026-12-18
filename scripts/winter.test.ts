import { test } from "node:test";
import assert from "node:assert/strict";
import { tallinnWinter } from "../src/lib/winter";
test("winter decoration follows the Tallinn calendar at both boundaries", () => {
	assert.equal(tallinnWinter(new Date("2026-11-30T21:59Z")), false);
	assert.equal(tallinnWinter(new Date("2026-11-30T22:00Z")), true);
	assert.equal(tallinnWinter(new Date("2027-02-28T21:59Z")), true);
	assert.equal(tallinnWinter(new Date("2027-02-28T22:00Z")), false);
});
