import assert from "node:assert/strict";
import { test } from "node:test";
import { count, parseCountHistory } from "../src/lib/collectionHistory";
import sitemap from "../src/app/sitemap";
import { december, editions } from "../src/data/yearbooks";
import {
	archiveLinks,
	articlesFor,
	copyKey,
	dayInTallinn,
	inEdition,
	releasesFor,
	shelfSummary,
	visibleCopies,
	visibleEdition,
	yearbookLink,
	type Edition
} from "../src/lib/yearbook";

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

test("Tallinn decides the day, including at the December boundary", () => {
	assert.equal(dayInTallinn("2026-12-06T22:00Z"), december.from);
	assert(inEdition(december, dayInTallinn("2026-12-18T21:59Z")));
	assert(!inEdition(december, dayInTallinn("2026-12-18T22:00Z")));
	assert(!inEdition({ ...december, from: "2026-01-01" }, "2026-02-29"));
	assert(!inEdition(december, "2026-12-7"));
	assert(!inEdition(december, "2026-12-06"));
	assert(december.cover && inEdition(december, december.cover.day));
	for (const event of december.milestones) {
		assert(inEdition(december, event.day));
		assert.match(event.commit, /^[a-f0-9]{40}$/);
		assert(event.en && event.et);
	}
});

test("December keeps one tally, even if a later copy appears or disappears", async () => {
	const saved = shelfSummary(december);
	assert.deepEqual(saved, {
		from: "2026-12-16",
		through: "2026-12-18",
		total: 155,
		net: null,
		point: { at: 1797441765088, cd: 129, vinyl: 26, mixed: 0 }
	});
	let reads = 0;
	assert.deepEqual(
		await visibleCopies(december, async () => {
			reads++;
			return [];
		}),
		[]
	);
	assert.equal(reads, 0);
	const updated = {
		...december,
		counts: {
			asOf: december.counts!.asOf,
			points: [
				saved!.point,
				{
					...saved!.point,
					at: saved!.point.at + 60000,
					vinyl: 24,
					mixed: 1
				}
			]
		}
	};
	assert.equal(shelfSummary(updated)?.net, -1);
	assert.equal(shelfSummary(updated)?.total, 154);
	assert.deepEqual(shelfSummary(december), saved);
	assert.equal(shelfSummary({ ...december, counts: undefined }), undefined);
	assert.throws(() => shelfSummary({ ...december, through: "2026-12-17" }));
	assert.throws(() =>
		shelfSummary({
			...december,
			counts: { asOf: saved!.point.at - 1, points: [saved!.point] }
		})
	);
});

test("a removed copy cannot be replaced by a duplicate pressing or a stale fallback", async () => {
	const row = {
		id: "test-pressing",
		copyId: "one",
		artist: "Example",
		title: "Test",
		format: "cd" as const,
		description: "never display"
	};
	const key = copyKey(row.copyId);
	const edition: Edition = {
		...december,
		records: [
			{ day: "2026-12-08", kind: "addition", key },
			{ day: "2026-12-17", kind: "discovery", key },
			{ day: "2026-12-20", kind: "discovery", key }
		]
	};
	const shown = await visibleCopies(edition, async () => [row]);
	assert.deepEqual(
		shown.map(x => x.kind),
		["addition", "discovery"]
	);
	assert.deepEqual(shown[0], {
		day: "2026-12-08",
		kind: "addition",
		artist: "Example",
		title: "Test",
		format: "cd",
		href: "/records/test-pressing"
	});
	assert.deepEqual(
		await visibleCopies(edition, async () => [{ ...row, copyId: "two" }]),
		[]
	);
	assert.deepEqual(
		await visibleCopies(edition, async () => {
			throw Error("offline");
		}),
		[]
	);
	assert.deepEqual(await visibleCopies(edition, async () => []), []);
	assert.equal(
		(
			await visibleCopies(edition, async () => [
				{ ...row, title: "Corrected" }
			])
		)[0].title,
		"Corrected"
	);
	assert.deepEqual(shelfSummary(edition), shelfSummary(december));
});

test("posts must be public, approved and inside the interval in both languages", () => {
	const approved = {
		...december,
		posts: [...december.posts, "/blog/no-longer-here"]
	};
	for (const locale of ["en", "et"] as const) {
		const articles = articlesFor(approved, locale);
		assert.deepEqual(
			articles.map(a => a.path),
			december.posts
		);
		assert.deepEqual(
			articles.map(a => dayInTallinn(a.published)),
			["2026-12-16", "2026-12-18"]
		);
		assert.equal(
			articlesFor({ ...approved, through: "2026-12-17" }, locale).length,
			1
		);
	}
	assert.notEqual(
		articlesFor(approved, "en")[0].title,
		articlesFor(approved, "et")[0].title
	);
});

test("the 963 collaborations retain musician credits and cannot count towards 2026", () => {
	for (const [year, slug, artists] of [
		[2024, "12-liitrit", ["Benakanister", "mehkel"]],
		[2025, "parnu-tartu-mixtape", ["SKIZØ", "Benakanister"]]
	] as const) {
		for (const locale of ["en", "et"] as const) {
			assert.deepEqual(
				releasesFor(
					{ ...december, releases: [{ day: december.from, slug }] },
					locale
				),
				[]
			);
			const from = year + "-01-01";
			const matches = releasesFor(
				{
					...december,
					year,
					from,
					through: year + "-12-31",
					releases: [
						{ day: from, slug },
						{ day: from, slug: "withdrawn" }
					]
				},
				locale
			);
			assert.equal(matches.length, 1);
			assert.deepEqual(matches[0].release.artists, artists);
		}
	}
});

test("a local preview override cannot publish a draft or add it to the sitemap", () => {
	const draft: Edition = { ...december, status: "draft" };
	const prod = {
		NODE_ENV: "production",
		VERCEL_ENV: "production",
		YEARBOOK_PREVIEW: "1"
	} as const;
	assert(!visibleEdition(draft, prod));
	assert(!visibleEdition(draft, { NODE_ENV: "production" }));
	assert(
		visibleEdition(draft, { NODE_ENV: "production", YEARBOOK_PREVIEW: "1" })
	);
	assert(
		visibleEdition(draft, { NODE_ENV: "production", VERCEL_ENV: "preview" })
	);
	assert(visibleEdition({ ...draft, status: "published" }, prod));
	for (const book of editions.filter(e => e.status === "draft")) {
		for (const path of ["/" + book.year, "/et/" + book.year]) {
			assert(!sitemap().some(row => new URL(row.url).pathname === path));
		}
	}
});

test("previous editions link only to older, published years, newest first", () => {
	const live = { ...december, status: "published" as const };
	assert.deepEqual(
		archiveLinks(
			[
				live,
				{ ...live, year: 2024 },
				{ ...live, year: 2028 },
				{ ...live, year: 2025 },
				{ ...live, year: 2023, status: "draft" }
			],
			2026
		),
		[2025, 2024]
	);
	assert.deepEqual(archiveLinks(editions, december.year), []);
});

test("draft shelf links use the real public history without changing published navigation", () => {
	for (const locale of ["en", "et"] as const) {
		const prefix = locale === "et" ? "/et" : "";
		for (const path of [
			"/physical-media#collection-history",
			"/physical-media?format=vinyl#collection",
			"/physical-media?view=wall#collection"
		]) {
			assert.equal(
				yearbookLink({ ...december, status: "draft" }, path, locale),
				"https://www.nigol.ee" + prefix + path
			);
			assert.equal(
				yearbookLink(
					{ ...december, status: "published" },
					path,
					locale
				),
				prefix + path
			);
		}
		assert.equal(yearbookLink(december, "/blog", locale), prefix + "/blog");
	}
});
