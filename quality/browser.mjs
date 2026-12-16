import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import axe from "axe-core";
import { chromium } from "playwright-core";

const placeholder = fileURLToPath(
	new URL(
		"../public/images/physical-media/covers/placeholder.jpg",
		import.meta.url
	)
);
const rankings = kind =>
	Array.from({ length: 10 }, (_, i) => ({
		id: String(i),
		name: `${kind} ${i + 1}`,
		url: `https://open.spotify.com/${kind}/${i}`,
		image: null,
		...(kind === "track" && { artists: "Test artist", year: "2024" })
	}));
const periods = items => ({ short: items, medium: items, long: items });
const fixtures = new Map([
	["/api/visitor", {}],
	[
		"/api/collection-history",
		{
			asOf: 4000,
			points: [
				{ at: 1000, cd: 129, vinyl: 26, mixed: 0 },
				{ at: 2000, cd: 130, vinyl: 26, mixed: 0 },
				{ at: 3000, cd: 129, vinyl: 26, mixed: 0 }
			]
		}
	],
	["/api/nowPlaying", { isPlayingNow: false, track: null }],
	[
		"/api/topMusic",
		{
			tracks: periods(rankings("track")),
			artists: rankings("artist"),
			genres: periods(["rap", "breakcore", "city pop"])
		}
	]
]);

// Keep the real catalogue, search index and local image optimizer in the test.
export async function setupPage(browser, origin, viewport) {
	const site = new URL(origin);
	assert(
		["127.0.0.1", "localhost"].includes(site.hostname),
		"Use a local production build"
	);
	const mobile = viewport.width < 600;
	const page = await browser.newPage({
		baseURL: site.origin,
		viewport,
		isMobile: mobile,
		hasTouch: mobile,
		reducedMotion: "reduce"
	});
	page.setDefaultTimeout(15000);
	await page.route("**/*", route => {
		const request = route.request();
		const url = new URL(request.url());
		const remoteCover =
			url.pathname === "/_next/image" &&
			/^https?:/.test(url.searchParams.get("url"));
		if (url.origin !== site.origin || remoteCover)
			return request.resourceType() === "image"
				? route.fulfill({ path: placeholder })
				: route.abort();
		if (fixtures.has(url.pathname))
			return route.fulfill({ json: fixtures.get(url.pathname) });
		if (url.pathname.startsWith("/_vercel/"))
			return route.fulfill({
				contentType: "application/javascript",
				body: ""
			});
		return route.continue();
	});
	return page;
}

async function scan(page, label) {
	const { overflow, violations, review } = await page.evaluate(async () => {
		await document.fonts.ready;
		const root = document.documentElement;
		const results = await window.axe.run(document, {
			runOnly: {
				type: "tag",
				values: [
					"wcag2a",
					"wcag2aa",
					"wcag21a",
					"wcag21aa",
					"wcag22aa",
					"best-practice"
				]
			},
			resultTypes: ["violations", "incomplete"]
		});
		return {
			overflow: root.scrollWidth - root.clientWidth,
			violations: results.violations,
			review: results.incomplete.map(item => item.id)
		};
	});
	console.log(page.viewportSize().width, label, "Manual checks", review);
	assert(overflow <= 0, `Horizontal overflow of ${overflow}px on ${label}`);
	for (const { id, helpUrl, nodes } of violations)
		for (const node of nodes)
			console.error(id, node.target, node.failureSummary, helpUrl);
	assert.equal(violations.length, 0, `Accessibility violations on ${label}`);
}

async function search(page) {
	await page.locator(".home-shelf").scrollIntoViewIfNeeded();
	await page
		.getByRole("navigation", { name: "Collection by format" })
		.waitFor();
	await scan(page, "/");
	const trigger = page.getByRole("button", { name: /^Search/ });
	if (page.viewportSize().width < 600) await trigger.tap();
	else {
		await trigger.focus();
		await page.keyboard.press("Control+k");
	}
	const dialog = page.getByRole("dialog", { name: "Site search" });
	await dialog.getByRole("combobox").fill("Digital art");
	const hit = dialog.getByRole("option", { name: /Digital art/ }).first();
	assert.equal(await hit.getAttribute("href"), "/digital-art");
	await scan(page, "Site search");
	for (const [query, href] of [
		[
			"quiet grace of someone",
			"/digital-art/tell-your-mother-you-love-her"
		],
		["building nigol", "/blog/building-nigol-ee"],
		["colophon", "/colophon"],
		["collection history", "/physical-media#collection-history"]
	]) {
		await dialog.getByRole("combobox").fill(query);
		assert.equal(
			await dialog.getByRole("option").first().getAttribute("href"),
			href
		);
	}
	await page.keyboard.press("Escape");
	await dialog.waitFor({ state: "detached" });
	assert(
		await trigger.evaluate(button => button === document.activeElement),
		"Search focus was lost"
	);
}

async function shelf(page, columns) {
	const pager = page.getByRole("navigation", {
		name: "Shelf pages above records"
	});
	await pager.scrollIntoViewIfNeeded();
	const cards = page.locator("#shelf-records .rr-record");
	const pages = [];
	for (const number of [1, 2]) {
		if (number === 2)
			await pager
				.getByRole("button", { name: "Next shelf page" })
				.click();
		await pager
			.locator(`select option:checked[value="${number}"]`)
			.waitFor({ state: "attached" });
		await page.evaluate(() => document.fonts.ready);
		const rows = await cards.evaluateAll(links =>
			links.map(a => Math.round(a.getBoundingClientRect().top))
		);
		assert.deepEqual(
			Object.values(Object.groupBy(rows, y => y)).map(row => row.length),
			[columns, columns, columns]
		);
		pages.push(await cards.evaluateAll(links => links.map(a => a.href)));
	}
	// Two physical copies of one release can legitimately share a URL.
	assert.notDeepEqual(pages[0], pages[1], "Shelf page did not advance");
	await scan(page, "/physical-media#collection");
	const chart = page.locator("#collection-history");
	await chart.scrollIntoViewIfNeeded();
	await chart.getByRole("button", { name: /CDs/ }).click();
	const slider = chart.getByRole("slider", { name: "Explore changes" });
	assert(
		await chart.evaluate(
			element =>
				element
					.querySelector(".history-plot svg")
					.getBoundingClientRect().bottom <
				element.querySelector(".history-dates").getBoundingClientRect()
					.top
		),
		"The chart overlaps the date labels"
	);
	await slider.press("ArrowLeft");
	assert.match(await chart.locator("output").innerText(), /130 CDs/);
	await slider.press("ArrowRight");
	assert.match(await chart.locator("output").innerText(), /129 CDs/);
	await scan(page, "/physical-media#collection-history");
	await page.locator("#spotify-listening").scrollIntoViewIfNeeded();
	await page.locator(".rr-chart-card").first().waitFor();
	await scan(page, "/physical-media#spotify-listening");
}

async function checkArtistLinks(page) {
	// Use the most represented artist so the mobile grid spans several rows.
	const entries = await page
		.locator(".rr-index-entry")
		.evaluateAll(rows =>
			rows.map(row =>
				Array.from(row.querySelectorAll("a"), a => a.pathname)
			)
		);
	assert(entries.length, "Empty record index");
	for (const [artist, record] of entries) {
		assert(artist?.startsWith("/records/artists/"), "Missing artist link");
		assert(record?.startsWith("/records/"), "Missing pressing link");
	}
	const [artist, records] = Object.entries(
		Object.groupBy(entries, ([path]) => path)
	).sort((a, b) => b[1].length - a[1].length)[0];
	const response = await page.goto(artist);
	assert.equal(response.status(), 200, artist);
	const visible = await page
		.locator(".rr-grid .rr-record:visible")
		.evaluateAll(links => links.map(a => a.pathname));
	assert.deepEqual(
		new Set(visible),
		new Set(records.map(([, path]) => path))
	);
	const data = await page
		.locator('script[type="application/ld+json"]')
		.textContent();
	const items = JSON.parse(data).mainEntity.itemListElement;
	assert.deepEqual(
		new Set(items.map(item => new URL(item.url).pathname)),
		new Set(visible)
	);
	await page.evaluate(axe.source);
	await scan(page, artist);
}

async function check(browser, origin, viewport, columns) {
	const page = await setupPage(browser, origin, viewport);
	const errors = [];
	page.on("pageerror", error => errors.push(error.message));
	await page.exposeFunction("reportCsp", directive =>
		errors.push("CSP blocked " + directive)
	);
	await page.addInitScript(() => {
		document.addEventListener("securitypolicyviolation", event =>
			window.reportCsp(event.effectiveDirective)
		);
	});
	for (const path of [
		"/",
		"/music",
		"/digital-art",
		"/digital-art/tell-your-mother-you-love-her",
		"/blog",
		"/blog/building-nigol-ee",
		"/colophon",
		"/physical-media",
		"/records",
		"/music/releases/12-liitrit",
		"/music/releases/parnu-tartu-mixtape"
	]) {
		const response = await page.goto(path);
		assert.equal(response.status(), 200, path);
		await page.evaluate(axe.source);
		if (path === "/") await search(page);
		else if (path === "/physical-media") await shelf(page, columns);
		else await scan(page, path);
		if (path === "/records") await checkArtistLinks(page);
		assert.deepEqual(errors, [], path);
	}
	const missing = await page.goto("/missing-page-test");
	assert.equal(missing.status(), 404);
	await page.getByRole("navigation", { name: "Available pages" }).waitFor();
	await page.evaluate(axe.source);
	await scan(page, "404");
	assert.deepEqual(errors, [], "404");
	await page.close();
}

if (
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	const browser = await chromium.launch({
		chromiumSandbox: true,
		executablePath: process.env.CHROME_PATH
	});
	try {
		await check(browser, process.argv[2], { width: 390, height: 844 }, 2);
		await check(browser, process.argv[2], { width: 1366, height: 890 }, 5);
	} finally {
		await browser.close();
	}
}
