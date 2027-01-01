import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { projectShelves } from "../src/lib/projectShelves";

// Test the API against the exact renderer going to visitors, without a network
// call or a snapshot of anyone's collection.
const build = JSON.parse(readFileSync("src/lib/plinthBuild.json", "utf8"));
const viewer = (file: string) => import("../public" + build.basePath + "/" + file + ".js");
const copy = (n: number) => ({
	id: "release-" + n,
	copyId: "copy-" + n,
	artist: "Same artist",
	title: "Same title",
	format: n < 140 ? "cd" : "vinyl",
	published: true,
	sortOrder: n
});

test("the pinned room places the exact public copy across all three bays", async () => {
	const { validateFeed } = await viewer("public-feed");
	const { publicCollection } = await viewer("public-collection");
	const { createBaySession } = await viewer("bay-session");
	// Repeat titles intentionally. The room must keep distinct physical IDs
	// even when a whole row represents copies of the same pressing.
	const copies = Array.from({ length: 204 }, (_, i) => ({
		...copy(i),
		editionConfirmed: true,
		packaging: i === 0 ? "Super Jewel Box" : i === 1 ? "Digipak" :
			i >= 140 && i < 151 ? "Gatefold" : null
	}));
	const hidden = { ...copy(copies.length), published: false };
	const feed = projectShelves([...copies, hidden]);
	const shelves = publicCollection(await validateFeed(feed));
	assert.equal(shelves.lookup.get("copy-0").item.kind, "jewel");
	assert.equal(shelves.lookup.size, copies.length);
	assert.equal(shelves.overflow.length, 0);
	const session = createBaySession(() => {}, shelves);
	session.enter();
	const bays = new Set<number>();
	for (const { copyId, id } of copies) {
		const slot = shelves.lookup.get(copyId);
		assert.equal(slot.item.publicId, id);
		const selection = session.inspect(copyId);
		assert.equal(selection.selectedId, copyId);
		assert.equal(selection.bay, slot.bay);
		bays.add(slot.bay);
		assert.equal(session.putBack().bay, slot.bay);
	}
	assert.equal(bays.size, 3);
	assert.throws(() => session.inspect(hidden.copyId));
	assert.throws(() => session.inspect("release-1"));
	session.inspect("copy-1");
	session.place();
	const next = publicCollection(await validateFeed(projectShelves([copy(2)])));
	const cleared = session.replace(next);
	assert.equal(cleared.mode, "browse");
	assert.equal(cleared.deskId, null);
	assert.equal(cleared.selectedId, null);
	assert.throws(() => session.inspect("copy-1"));
});

test("an empty or corrupted projection cannot become a sample shelf", async () => {
	const { validateFeed } = await viewer("public-feed");
	const { publicCollection } = await viewer("public-collection");
	const empty = await validateFeed(projectShelves([]));
	assert.equal(publicCollection(empty).all.length, 0);
	const changed = projectShelves([copy(0)]);
	changed.items[0].copyId = "other";
	await assert.rejects(validateFeed(changed));
});
