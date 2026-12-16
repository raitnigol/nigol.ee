import assert from "node:assert/strict";
import { test } from "node:test";
import { shelfPage } from "../src/lib/catalogue";

test("three full rows on every shelf page except the last, without missing or repeated records", () => {
	for (const columns of [2, 3, 4, 5]) {
		for (const total of [1, 5, 6, 9, 12, 15, 16, 26, 129, 155, 204]) {
			const seen: number[] = [];
			for (let anchor = 0; anchor < total; anchor += columns * 3) {
				const { size, pages, page, start, end } = shelfPage(
					total,
					columns,
					anchor
				);
				assert.equal(size, columns * 3);
				assert.equal(start, anchor);
				assert.equal(end - start, page < pages ? size : total - anchor);
				for (let i = start; i < end; i++) seen.push(i);
			}
			assert.deepEqual(
				seen,
				Array.from({ length: total }, (_, i) => i)
			);
		}
	}
});
test("paging clamps when a shelf shrinks and retains the anchor across column changes", () => {
	assert.deepEqual(shelfPage(0, 5, 30), {
		start: 0,
		end: 0,
		page: 1,
		pages: 0,
		size: 15
	});
	assert.deepEqual(shelfPage(155, 5, 150), {
		start: 150,
		end: 155,
		page: 11,
		pages: 11,
		size: 15
	});
	assert.equal(shelfPage(155, 2, 150).page, 26);
	assert.equal(shelfPage(26, 2, 150).page, 5);
	for (const columns of [2, 3, 4, 5]) {
		const page = shelfPage(155, columns, 45);
		assert.ok(page.start <= 45 && page.end > 45);
	}
});
