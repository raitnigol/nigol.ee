import test from "node:test";
import assert from "node:assert/strict";
import { publicShelves } from "../src/lib/handpicked";

const discs = [
	"the-infamous",
	"hell-on-earth",
	"murda-muzik",
	"infamy",
	"amerikaz-nightmare"
].map(title => ({ id: "cd-mobb-deep-" + title }));

test("a handpicked shelf keeps its running order, one entry per public release", () => {
	const [s] = publicShelves([...discs].reverse().concat(discs[3]));
	assert.equal(s.path, "/records/shelves/mobb-deep");
	assert.equal(s.count, "5 records");
	assert.deepEqual(s.records, discs);
});
test("withdrawals leave no stale references in single-record or empty selections", () => {
	const [s] = publicShelves([discs[1]]);
	assert.equal(s.count, "1 record");
	assert.deepEqual(s.records, [discs[1]]);
	assert.ok(!JSON.stringify(s).includes(discs[0].id));
	assert.deepEqual(publicShelves([{ id: "some-other-record" }]), []);
	assert.deepEqual(publicShelves([]), []);
});
