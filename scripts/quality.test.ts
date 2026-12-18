import assert from "node:assert/strict";
import { test } from "node:test";
import { allowed, catalogue, fieldResult } from "../quality/health-checks.mjs";
import { inspect } from "../quality/health-http.mjs";
import { fieldReport } from "../quality/field.mjs";

const first = {
	id: "record-one",
	copyId: "one",
	title: "Demo",
	artist: "Example",
	format: "cd"
};
const second = { ...first, id: "record-two", copyId: "two" };

test("Two copies of the same pressing are informational", () => {
	assert.deepEqual(catalogue([first, second]), [
		{
			type: "info",
			reason: "Matching title and format, distinct copies",
			where: "rows 1 and 2"
		}
	]);
	assert.deepEqual(catalogue([first, { ...second, format: "vinyl" }]), []);
});
test("Missing IDs and duplicate links are distinct from conflicting copy IDs", () => {
	const issues = catalogue([
		first,
		{ ...second, id: " ", copyId: "three" },
		{ ...second, id: first.id },
		{ ...second, copyId: first.copyId, title: "Other" }
	]);
	assert.deepEqual(
		issues.map(issue => issue.reason),
		["Missing id", "Repeated id", "Repeated copyId with conflicting title"]
	);
	assert.ok(issues.every(issue => issue.type === "error"));
	assert.doesNotMatch(JSON.stringify(issues), /record-one|Example|Other/);
	assert.equal(catalogue([])[0].type, "error");
});
test("Invalid cover and track count fail, questionable edition metadata warrants review", () => {
	const issues = catalogue([
		{
			...first,
			year: "2020",
			editionDate: "2015-03-04",
			tracks: 0,
			image: "/art/placeholder.jpg"
		}
	]);
	assert.deepEqual(
		issues.map(issue => issue.type),
		["review", "review", "error", "error"]
	);
});
const external = new URL("https://www.internet.ee/");
const skipDelay = async () => {};
function statuses(...codes: number[]) {
	return inspect(
		external,
		"link",
		async () => new Response(null, { status: codes.shift() }),
		skipDelay
	);
}
test("A missing page needs confirmation and a temporary outage is never marked broken", async () => {
	assert.deepEqual(await statuses(404, 404), {
		type: "error",
		reason: "HTTP 404 then HTTP 404"
	});
	assert.equal((await statuses(410, 410)).type, "error");
	assert.equal((await statuses(404, 503)).type, "review");
	assert.equal((await statuses(503, 503)).type, "review");
	assert.equal((await statuses(503, 200)).type, "ok");
	assert.equal((await statuses(429)).type, "review");
	const result = await inspect(
		external,
		"link",
		async () => {
			throw new DOMException("Test", "TimeoutError");
		},
		skipDelay
	);
	assert.deepEqual(result, {
		type: "review",
		reason: "Timeout then Timeout"
	});
});
test("HTTP, credentials, nonstandard ports and external redirects stay outside the allowlist", async () => {
	for (const url of [
		"https://example.org",
		"http://www.internet.ee",
		"https://user@www.internet.ee",
		"https://www.internet.ee:8443"
	])
		assert.equal(allowed(new URL(url)), false);
	let calls = 0;
	const result = await inspect(
		external,
		"link",
		async () => {
			calls++;
			return Response.redirect("https://example.org/test");
		},
		skipDelay
	);
	assert.equal(calls, 1);
	assert.equal(result.type, "review");
});
test("Cover Art Archive mirrors may only serve the requested MusicBrainz release", () => {
	const id = "0ab0cb1e-eac0-4baa-9f6d-cbdc91804703";
	const source = new URL(
		"https://coverartarchive.org/release/" + id + "/front-500"
	);
	const mirror = new URL(
		"https://ia801234.us.archive.org/21/items/mbid-" + id + "/front.jpg"
	);
	assert.equal(allowed(mirror, source), true);
	const ca = new URL(mirror.href.replace("ia801234.us", "dn710709.ca"));
	assert.equal(allowed(ca, source), true);
	assert.equal(allowed(new URL(ca.href.replace(id, "other")), source), false);
	assert.equal(allowed(mirror, external), false);
	assert.equal(allowed(new URL("/other", mirror), source), false);
	assert.equal(
		allowed(
			new URL(
				mirror.href.replace("archive.org", "archive.org.example.com")
			),
			source
		),
		false
	);
});

test("A successful HTTP response alone cannot validate a share card", async () => {
	const bytes = Buffer.alloc(24);
	bytes.write("89504e470d0a1a0a", 0, "hex");
	bytes.writeUInt32BE(1200, 16);
	bytes.writeUInt32BE(630, 20);
	const card = () =>
		inspect(
			external,
			"wide",
			async () =>
				new Response(bytes, {
					headers: { "Content-Type": "image/png" }
				}),
			skipDelay
		);
	assert.equal((await card()).type, "ok");
	bytes.writeUInt32BE(600, 16);
	assert.equal((await card()).type, "error");
	assert.equal(
		(
			await inspect(
				external,
				"image",
				async () =>
					new Response("<html>", {
						headers: { "Content-Type": "text/html" }
					}),
				skipDelay
			)
		).type,
		"review"
	);
	assert.equal(
		(
			await inspect(
				external,
				"image",
				async () => new Response(null, { status: 204 }),
				skipDelay
			)
		).type,
		"error"
	);
});
test("Real-visit thresholds are per metric, with no percentile assigned to a small sample", () => {
	assert.deepEqual(fieldResult("lcpMs", 99, 3000), {
		status: "insufficient",
		count: 99
	});
	assert.equal(fieldResult("lcpMs", 100, 2500).status, "ok");
	assert.equal(fieldResult("inpMs", 100, 201).status, "review");
	assert.equal(fieldResult("cls", 100, 0.11).status, "review");
	assert.throws(() => fieldResult("cls", 100, -1));
	assert.throws(() => fieldResult("other", 100, 2));
	assert.throws(() => fieldResult("cls", -1, 1));
});
test("The field report keeps languages separate, rejects duplicates and never echoes private paths", () => {
	const window = { from: "2026-12-01", to: "2026-12-07" };
	const row = { path: "/et/music", metric: "lcpMs", count: 98, p75: 3456 };
	const report = fieldReport({
		...window,
		measurements: [row, { ...row, path: "/music", count: 115, p75: 1500 }]
	});
	assert.match(report, /\| \/et\/music \| Too few \(98\) \| Unavailable/);
	assert.match(report, /\| \/music \| 1500 \(115, ok\)/);
	assert.doesNotMatch(report, /3456/);
	assert.throws(() => fieldReport({ ...window, measurements: [row, row] }));
	assert.throws(() =>
		fieldReport({
			...window,
			measurements: [{ ...row, path: "/music?key=private" }]
		})
	);
	assert.throws(() =>
		fieldReport({ ...window, to: "2026-12-32", measurements: [] })
	);
});
