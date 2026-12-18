import assert from "node:assert/strict";
import { test } from "node:test";
import { count, parseCountHistory } from "../src/lib/collectionHistory";

// Fictional only. The public count endpoint must never start carrying event IDs.
test("a same-day swap changes two copies but leaves zero net growth and no identities", () => {
	const opening = [
		"paper-harbour",
		...Array.from({ length: 11 }, (_, i) => "cd-" + i)
	];
	const shelf = new Set(opening);
	const events = [
		{
			at: Date.parse("2026-12-28T12:00:00+02:00"),
			action: "add",
			id: "signal-gardens"
		},
		{
			at: Date.parse("2026-12-28T15:00:00+02:00"),
			action: "remove",
			id: "paper-harbour"
		}
	];
	const changes = events.map(event => {
		if (event.action === "add") shelf.add(event.id);
		else shelf.delete(event.id);
		return { ...event, cd: shelf.size, vinyl: 0, mixed: 0 };
	});
	const points = parseCountHistory([
		{
			at: Date.parse("2026-12-28T09:00:00+02:00"),
			cd: opening.length,
			vinyl: 0,
			mixed: 0
		},
		...changes
	]);
	assert.deepEqual(
		points.map(p => count(p, "all")),
		[12, 13, 12]
	);
	assert.equal(shelf.has(opening[0]), false);
	assert.equal(shelf.has("signal-gardens"), true);
	for (const point of points)
		assert.deepEqual(Object.keys(point), ["at", "cd", "vinyl", "mixed"]);
});
