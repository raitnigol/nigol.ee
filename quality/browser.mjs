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
		...(kind === "track" && {
			artists: "Test artist",
			year: "2024",
			album: {
				id: i === 0 ? "1cCAb1vN8uUsdfEylVmTLs" : "unknown",
				name: i < 2 ? "The Infamous" : "Uncollected album",
				artists: ["Mobb Deep"]
			}
		})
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
	[
		"/api/nowPlaying",
		{
			isPlayingNow: true,
			isPaused: false,
			progressMs: 0,
			shelfRecords: [],
			track: {
				name: "Test song",
				artists: [{ name: "Test artist" }],
				duration_ms: 200000,
				album: { name: "Uncollected album", images: [] },
				external_urls: { spotify: "https://open.spotify.com/" }
			}
		}
	],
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
export async function setupPage(browser, origin, viewport, options = {}) {
	const site = new URL(origin);
	assert(
		["127.0.0.1", "localhost"].includes(site.hostname),
		"Use a local production build"
	);
	const mobile = viewport.width < 600;
	const page = await browser.newPage({
		baseURL: site.origin,
		viewport,
		// Firefox uses the same CSS viewport but has no isMobile emulation.
		isMobile: mobile && browser.browserType().name() !== "firefox",
		hasTouch: mobile,
		reducedMotion: "reduce",
		...options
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
	const numbers = await page
		.locator(".home-shelf__counts strong")
		.evaluateAll(items =>
			items.map(n => {
				const { left, top } = n.getBoundingClientRect();
				return { left, top };
			})
		);
	assert(numbers.length >= 2);
	if (numbers[0].top !== numbers[1].top)
		assert(
			Math.abs(numbers[0].left - numbers[1].left) < 1,
			"Shelf counts are indented"
		);
	const spotify = page.locator(".home-shelf + #spotify.home-section");
	await spotify.scrollIntoViewIfNeeded();
	await spotify.getByRole("heading", { name: "Now playing" }).waitFor();
	assert.equal(
		await spotify
			.getByRole("link", { name: "Listening history" })
			.getAttribute("href"),
		"/physical-media#spotify-listening"
	);
	assert.equal(
		await page
			.locator("#spotify + .home-terminals > .home-terminal")
			.count(),
		2
	);
	await page.getByText("Not on my shelf", { exact: true }).waitFor();
	await page.getByRole("progressbar", { name: "Track progress" }).waitFor();
	const mark = page.locator("link[data-playback-icon]");
	await mark.waitFor({ state: "attached" });
	await page.evaluate(() => window.dispatchEvent(new Event("offline")));
	assert.equal(await mark.count(), 0);
	assert.equal(
		await page.locator('link[rel="icon"][href="/favicon.ico"]').count(),
		1
	);
	await page.evaluate(() => window.dispatchEvent(new Event("online")));
	await mark.waitFor({ state: "attached" });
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
		["building nigol", "/blog/building-nigol-ee"],
		["IFPI", "/blog/cd-matrix-codes-guide"],
		["colophon", "/colophon"],
		["collection history", "/physical-media#collection-history"]
	]) {
		await dialog.getByRole("combobox").fill(query);
		assert.equal(
			await dialog.getByRole("option").first().getAttribute("href"),
			href
		);
	}
	const input = dialog.getByRole("combobox");
	await input.fill("?");
	const results = dialog.getByRole("option");
	await dialog.getByText("1 result", { exact: true }).waitFor();
	assert.equal(await results.count(), 1);
	assert.equal(
		await results.first().getAttribute("href"),
		"/records/cd-xxxtentacion-question-mark"
	);
	await input.fill("format:cd year:2015 Rocky");
	await dialog.getByText("1 result", { exact: true }).waitFor();
	assert.match(await results.first().innerText(), /AT.LONG.LAST/);
	await input.fill("XXXTENTACION");
	const artist = dialog.getByRole("group", { name: "Artists" });
	const records = dialog.getByRole("group", { name: "Records" });
	await records.waitFor();
	assert.equal(await artist.getByRole("option").count(), 1);
	assert.equal(await results.first().getAttribute("aria-selected"), "true");
	await input.press("ArrowDown");
	assert.equal(
		await records.getByRole("option").first().getAttribute("aria-selected"),
		"true"
	);
	await scan(page, "Grouped search results");
	await page.keyboard.press("Escape");
	await dialog.waitFor({ state: "detached" });
	assert(
		await trigger.evaluate(button => button === document.activeElement),
		"Search focus was lost"
	);
	await page.keyboard.press("/");
	await dialog.waitFor();
	assert.equal(await input.inputValue(), "");
	await input.press("/");
	assert.equal(await input.inputValue(), "/");
	await page.keyboard.press("Escape");
	await dialog.waitFor({ state: "detached" });
}

async function musicNavigation(page) {
	if (page.viewportSize().width < 900) return;
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.evaluate(() =>
		window.scrollTo({ top: 140, behavior: "instant" })
	);
	await page.locator('.primary-nav [href="/music"]').click();
	await page.locator("#pohhu-contents [aria-current]").waitFor();
	await page.evaluate(() => document.fonts.ready);
	assert.equal(
		await page.evaluate(() => scrollY),
		0,
		"Music header starts clipped"
	);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page
		.locator('#pohhu-contents [href="#pohhu-physical-media"]')
		.click();
	await page.waitForURL("**/music#pohhu-physical-media");
	assert(await page.evaluate(() => scrollY > 0));
	await page.locator('.primary-nav [href="/music"]').click();
	await page.waitForURL("**/music");
	assert.equal(await page.evaluate(() => scrollY), 0);
}
async function checkBottomPager(page) {
	const pager = page.getByRole("navigation", {
		name: "Shelf pages below records"
	});
	const select = pager.getByRole("combobox");
	const last = await select.locator("option").count();
	await pager.evaluate(element =>
		element.scrollIntoView({ block: "center", behavior: "instant" })
	);
	const next = pager.getByRole("button", { name: "Next shelf page" });
	const origin = await next.boundingBox();
	for (const target of [last - 1, last, 1]) {
		if (target === last) await next.click();
		else await select.selectOption(String(target));
		await pager
			.locator(`select option:checked[value="${target}"]`)
			.waitFor({ state: "attached" });
		const after = await next.boundingBox();
		assert(
			Math.abs(after.y - origin.y) <= 1 &&
				Math.abs(after.x - origin.x) <= 1,
			"Bottom shelf pager moved"
		);
	}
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
	await cards.first().click();
	const modal = page.locator("dialog.rr-dialog[open]");
	await modal.waitFor();
	assert(await modal.evaluate(d => d.scrollWidth === d.clientWidth));
	await scan(page, "Shelf record dialog");
	await page.keyboard.press("Escape");
	await modal.waitFor({ state: "detached" });
	// Cross the page boundary in both directions. The original Back entry
	// must stay intact even when the selected copy changes.
	await cards.first().click();
	await modal.waitFor();
	const historySize = await page.evaluate(() => history.length);
	const prev = modal.getByRole("button", { name: "Previous record" });
	if (columns === 2) await prev.tap();
	else await page.keyboard.press("ArrowLeft");
	assert.equal(
		await modal.locator("#rr-detail-title").innerText(),
		await cards.last().locator("strong").innerText()
	);
	assert.equal(await cards.last().evaluate(a => a.href), pages[0].at(-1));
	await page.keyboard.press("/");
	assert.equal(await page.locator("dialog.site-finder").count(), 0);
	await page.keyboard.press("ArrowRight");
	assert.equal(await cards.first().evaluate(a => a.href), pages[1][0]);
	assert.equal(await page.evaluate(() => history.length), historySize);
	await page.keyboard.press("Escape");
	await modal.waitFor({ state: "detached" });
	await page.waitForFunction(
		() =>
			document.activeElement ===
			document.querySelector("#shelf-records .rr-record")
	);
	await checkBottomPager(page);
	const searchBox = page.getByRole("searchbox", {
		name: "Find an artist or record"
	});
	await searchBox.press("/");
	assert.equal(await searchBox.inputValue(), "/");
	await searchBox.fill("?");
	await page
		.locator(
			'#shelf-records .rr-record[href="/records/cd-xxxtentacion-question-mark"]'
		)
		.waitFor();
	assert.equal(await cards.count(), 1);
	await searchBox.fill("format:cd year:2015 Rocky");
	const year = page.getByRole("combobox", { name: "Album year" });
	const signed = page.getByRole("button", { name: "Signed", exact: true });
	assert.equal(await year.inputValue(), "2015");
	assert.equal(await cards.count(), 1);
	await signed.click();
	await page.getByText("No matching records.", { exact: true }).waitFor();
	assert.equal(
		await searchBox.inputValue(),
		"format:cd year:2015 Rocky signed"
	);
	await scan(page, "Empty filtered shelf");
	await signed.click();
	await year.selectOption("");
	assert.equal(await searchBox.inputValue(), "format:cd Rocky");
	await page.locator(".rr-formats button").first().click();
	assert.equal(await searchBox.inputValue(), "Rocky");
	await searchBox.clear();
	await year.selectOption("2015");
	await page.locator(".rr-formats button").filter({ hasText: "CDs" }).click();
	await page.locator(".rr-tools .rr-sort select").selectOption("artist");
	await page.getByRole("button", { name: "Compact index" }).click();
	const links = () => cards.evaluateAll(items => items.map(a => a.href));
	const before = await links();
	assert(before.length > 1);
	await scan(page, "Filtered list");
	const origin = new URL(page.url()).origin;
	await page
		.context()
		.grantPermissions(["clipboard-write", "clipboard-read"], { origin });
	await page.getByRole("button", { name: "Copy shelf link" }).click();
	await page.getByText("Link copied", { exact: true }).waitFor();
	const shared = new URL(
		await page.evaluate(() => navigator.clipboard.readText())
	);
	assert.equal(shared.origin, origin);
	assert.equal(shared.hash, "#collection");
	assert.equal(shared.searchParams.get("q"), "year:2015");
	assert.equal(shared.searchParams.get("format"), "cd");
	assert.equal(shared.searchParams.get("view"), "list");
	assert.equal(shared.searchParams.get("sort"), "artist");
	const fresh = await setupPage(
		page.context().browser(),
		origin,
		page.viewportSize()
	);
	try {
		await fresh.goto(shared.href);
		await fresh.locator("#shelf-records.rr-list").waitFor();
		const restored = await fresh
			.locator("#shelf-records .rr-record")
			.evaluateAll(items => items.map(a => a.href));
		assert.deepEqual(restored, before);
	} finally {
		await fresh.close();
	}
	await page.getByRole("button", { name: "Reset shelf" }).click();
	const chart = page.locator("#collection-history");
	await chart.scrollIntoViewIfNeeded();
	await chart.locator(".history-split").waitFor();
	await scan(page, "Collection format split");
	assert.match(await chart.locator(".history-split").innerText(), /83\.2%/);
	await chart.getByRole("slider").press("ArrowLeft");
	assert.match(await chart.locator(".history-split").innerText(), /83\.3%/);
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
	const stats = chart.locator(".rr-insights");
	const breakdown = stats.getByRole("group", {
		name: "Collection breakdown"
	});
	await chart.getByRole("button", { name: /All records/ }).click();
	assert.equal(
		await stats.locator("dd").first().innerText(),
		await page.locator(".rr-formats button span").first().innerText()
	);
	await breakdown.getByRole("button", { name: "Decades" }).click();
	await stats.getByText("Album release decade", { exact: true }).waitFor();
	await breakdown.getByRole("button", { name: "Territories" }).click();
	await stats.getByText(/known release territory/).waitFor();
	await breakdown.getByRole("button", { name: "Changes" }).click();
	await stats.getByRole("button", { name: "Yearly" }).click();
	await stats.getByText("First count", { exact: false }).first().waitFor();
	await scan(page, "Collection changes");
	await page.locator("#spotify-listening").scrollIntoViewIfNeeded();
	await page.locator(".rr-chart-card").first().waitFor();
	const shelfMatches = page.locator(".rr-track-shelf").first();
	await shelfMatches.locator("summary").click();
	assert.match(await shelfMatches.locator("summary").innerText(), /1 of 10/);
	assert.equal(await shelfMatches.locator(".match-maybe a").count(), 1);
	await shelfMatches.locator("a").first().click();
	await page.locator(".rr-dialog[open]").waitFor();
	await page.keyboard.press("Escape");
	await page.locator(".rr-dialog[open]").waitFor({ state: "detached" });
	await scan(page, "/physical-media#spotify-listening");
}

async function coverWall(page) {
	const tiles = page.locator("#shelf-records.rr-wall .rr-record");
	assert.equal(await tiles.count(), 0);
	await page.getByRole("button", { name: "Cover wall" }).click();
	const total = Number(
		await page.locator(".rr-formats button span").first().innerText()
	);
	assert.equal(
		await page.locator("#shelf-records.rr-wall .rr-record:visible").count(),
		total,
		"An old pagination rule hid part of the wall"
	);
	const recently = page.getByRole("button", { name: "Recently viewed" });
	await recently.click();
	const optIn = page.getByRole("switch", { name: "Remember records" });
	assert.equal(await optIn.getAttribute("aria-checked"), "false");
	await optIn.click();
	await page.locator('[data-band="pink"]').click();
	await page.waitForURL(/colour=pink/);
	const modal = page.locator("dialog.rr-dialog[open]");
	const first = tiles.first();
	await first.press("ArrowRight");
	assert(await tiles.nth(1).evaluate(el => el === document.activeElement));
	await page.keyboard.press("Enter");
	await modal.waitFor();
	await page.keyboard.press("ArrowLeft");
	await page.keyboard.press("Escape");
	await modal.waitFor({ state: "detached" });
	await page.waitForFunction(
		() =>
			document.activeElement ===
			document.querySelector(".rr-wall .rr-record")
	);
	const list = page.locator("#rr-recent li");
	assert.equal(await list.count(), 2);
	const titles = await list.locator("b").allTextContents();
	await tiles.nth(1).click();
	await modal.waitFor();
	await page.keyboard.press("Escape");
	await modal.waitFor({ state: "detached" });
	assert.deepEqual(
		await list.locator("b").allTextContents(),
		titles.reverse()
	);
	await scan(page, "Pink wall and recent records");
	await page.getByRole("button", { name: "Clear list" }).click();
	assert.equal(await list.count(), 0);
	await optIn.click();
	assert.equal(await optIn.getAttribute("aria-checked"), "false");
	await page.locator(".language-switch a").click();
	await page.waitForURL(/\/et\/physical-media.*colour=pink/);
	await page.locator('[data-band="pink"][aria-pressed=true]').waitFor();
	assert.equal(
		await tiles.count(),
		Number(await page.locator('[data-band="pink"] .rr-total').innerText())
	);

	// A direct link can start loading artwork before hydration. Fail both
	// the thumbnail and its original. The tile should still open by keyboard.
	const images = /i\.scdn\.co/;
	const offline = route => route.abort();
	await page.route(images, offline);
	try {
		await page.goto("/physical-media?view=wall&colour=pink#collection");
		const fallback = tiles
			.filter({
				has: page.locator('img[src$="/covers/placeholder.jpg"]')
			})
			.first();
		await fallback.waitFor();
		await fallback.locator("img").evaluate(image => image.decode());
		assert.match(await fallback.ariaSnapshot(), /link ".+ · (CD|Vinyl)/);
		await fallback.press("Enter");
		await modal.waitFor();
		await page.keyboard.press("Escape");
		await modal.waitFor({ state: "detached" });
	} finally {
		await page.unroute(images, offline);
	}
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

async function terminal(page) {
	const field = page.getByRole("textbox", { name: "Terminal command" });
	const output = page.locator("#terminal .terminal-output");
	const login = await page.locator(".home-terminal__ssh-output").innerText();
	assert.match(login, /Debian GNU\/Linux/);
	if (
		await page.evaluate(
			() =>
				matchMedia(
					"(max-width: 42rem), (max-height: 32rem) and (pointer: coarse)"
				).matches
		)
	)
		assert.doesNotMatch(
			login,
			/authenticity|ED25519|fingerprint|known hosts/
		);
	else assert.match(login, /ED25519 key fingerprint/);
	await field.fill("cat w");
	await field.press("Tab");
	assert.equal(await field.inputValue(), "cat work.txt");
	await field.press("Enter");
	await page.waitForURL("**/#work");
	await field.fill("unrecognised");
	await field.press("Enter");
	await output.getByText(/Unknown command/).waitFor();
	await field.press("ArrowUp");
	assert.equal(await field.inputValue(), "cat work.txt");
	await field.press("ArrowDown");
	assert.equal(await field.inputValue(), "");
	const help = page
		.locator(".terminal-hints")
		.getByRole("button", { name: "help" });
	if (page.viewportSize().width < 600) await help.tap();
	else await help.click();
	await output.getByRole("button", { name: "neofetch" }).click();
	await output.getByText(/Next.js/).waitFor();
	assert.equal(
		await output.locator(".home-terminal__cmd").innerText(),
		"neofetch"
	);
	assert((await output.boundingBox()).y < (await field.boundingBox()).y);
	await scan(page, "Terminal output");
	const empty = route => route.fulfill({ json: [] });
	await page.route("**/api/search", empty);
	await field.fill("shelf --random");
	await page.locator("#terminal button[type=submit]").click();
	await output.getByText(/shelf is empty/).waitFor();
	await page.unroute("**/api/search", empty);
	await field.fill("meow");
	await field.press("Enter");
	await output.locator('.terminal-pick a[href^="/records/"]').waitFor();
	await page.getByRole("button", { name: "Let Neko sleep" }).click();
	await page.getByRole("button", { name: "Wake Neko" }).click();
	assert.equal(
		await page.locator("[data-neko]").count(),
		0,
		"Respect reduced motion"
	);
	await page
		.locator(".terminal-hints")
		.getByRole("button", { name: "clear" })
		.click();
	assert.equal(await output.innerText(), "");
	const cow = page.locator("#cow-output pre");
	const previous = await cow.innerText();
	await page.locator(".home-cowsay-random").click();
	await page.waitForFunction(
		old => document.querySelector("#cow-output pre").innerText !== old,
		previous
	);
}

async function network(page) {
	const choices = page.getByRole("group", { name: "Request steps" });
	const scene = page.locator("#network-scene");
	const pagerTop = () =>
		page.locator(".network-pager").evaluate(el => el.offsetTop);
	const initialTop = await pagerTop();
	const next = page.getByRole("button", { name: "Next", exact: true });
	for (const title of [
		"Connect securely",
		"Get the homepage",
		"Draw the profile",
		"Fill the shelf"
	]) {
		await next.click();
		await scene.getByRole("heading", { name: title }).waitFor();
		assert.equal(
			await pagerTop(),
			initialTop,
			"Step controls moved on " + title
		);
	}
	assert.match(await scene.innerText(), /collection-preview/);
	await page.getByRole("button", { name: "Replay" }).click();
	await choices.getByRole("button", { name: /CDN/ }).press("Enter");
	assert.match(await scene.innerText(), /HIT/);
	assert.equal(
		await scene
			.locator("svg")
			.evaluate(el => el.getAnimations({ subtree: true }).length),
		0
	);
	await page.locator(".network summary").click();
	assert.equal(await page.locator(".network details li").count(), 5);
	await scan(page, "Network text alternative");
}

async function article(page) {
	const progress = page.locator("progress.reading-progress");
	await progress.waitFor();
	await page.evaluate(() =>
		window.scrollTo({
			top: document.documentElement.scrollHeight,
			behavior: "instant"
		})
	);
	await page.waitForFunction(
		() => document.querySelector("progress.reading-progress").value === 1
	);
	assert.equal(await page.locator('.post a[href="/network"]').count(), 1);
}

async function cdGuide(page) {
	const missing = await page
		.locator(".cd-toc a")
		.evaluateAll(links =>
			links
				.filter(link => !document.getElementById(link.hash.slice(1)))
				.map(link => link.hash)
		);
	assert.deepEqual(missing, [], "CD guide contents has a broken anchor");
	await page.locator('.cd-toc a[href="#worked-example"]').click();
	await page.waitForURL(/#worked-example$/);
	await page.waitForFunction(() => {
		const top = document
			.getElementById("worked-example")
			.getBoundingClientRect().top;
		return top >= 0 && top < innerHeight;
	});
	const position = await page.evaluate(() => ({
		heading: document
			.getElementById("worked-example")
			.getBoundingClientRect().top,
		header: document.querySelector(".site-header").getBoundingClientRect()
			.bottom
	}));
	assert(
		position.heading >= position.header - 1,
		"The CD guide contents scrolls a heading behind the site header"
	);
	await scan(page, "CD guide worked example");
}

async function languages(page) {
	const lang = () => page.locator("html").getAttribute("lang");
	const toggle = page.locator(".language-switch a");
	const input = page.locator("#terminal-command");
	assert.equal(await lang(), "et");
	await input.fill("cat w");
	await input.press("Tab");
	assert.equal(await input.inputValue(), "cat work.txt");
	await input.press("Enter");
	await page.waitForURL("**/et#work");
	await toggle.click();
	await page.waitForURL("**/#work");
	assert.equal(await lang(), "en");
	await toggle.click();
	await page.waitForURL("**/et#work");
	await page.locator("#work").waitFor();
	assert.equal(await lang(), "et");
	await page.locator(".search-trigger").click();
	const dialog = page.getByRole("dialog", { name: "Otsing" });
	const query = dialog.getByRole("combobox");
	await query.fill("digikunst");
	const hit = dialog.getByRole("option").first();
	assert.equal(await hit.getAttribute("href"), "/et/digital-art");
	await query.fill("formaat:cd aasta:2015 Rocky");
	await dialog.getByText("1 vaste", { exact: true }).waitFor();
	assert.match(await hit.getAttribute("href"), /^\/et\/records\//);
	await page.keyboard.press("Escape");
	await page.locator('.primary-nav [href="/et/blog"]').click();
	await page.waitForURL("**/et/blog");
	await page.locator(".blog-index").waitFor();
	assert.equal(await lang(), "et");

	// Hydration consumes the one-time shelf position. Wait for it before
	// interacting with a streamed, server-rendered select.
	const section = page.viewportSize().width < 600 ? "#collection" : "#cds";
	const filters = "?format=cd&sort=artist&view=list&shelfStart=0" + section;
	const cards = page.locator("#shelf-records .rr-record");
	const picker = page.locator(".rr-page-picker select").first();
	await page.goto("/physical-media" + filters);
	await picker.waitFor({ state: "attached" });
	await page.waitForFunction(() => !location.search.includes("shelfStart"));
	await picker.selectOption("2");
	await page
		.locator('#shelf-records[data-start]:not([data-start="0"])')
		.waitFor();
	const titles = () => cards.locator("strong").allTextContents();
	const before = await titles();
	assert(before.length > 0);
	await toggle.click();
	await page.waitForURL("**/et/physical-media**");
	await cards.first().waitFor();
	await page.waitForFunction(() => !location.search.includes("shelfStart"));
	const url = new URL(page.url());
	assert.equal(url.searchParams.get("format"), "cd");
	assert.equal(url.searchParams.get("sort"), "artist");
	assert.equal(url.searchParams.get("view"), "list");
	assert.equal(url.hash, section);
	assert.equal(await picker.inputValue(), "2");
	assert.deepEqual(await titles(), before);
	await page.evaluate(axe.source);
	await scan(page, "/et/physical-media filtered list");
	await cards.first().click();
	await page.locator("dialog.rr-dialog[open]").waitFor();
	await scan(page, "Estonian record dialog");
	await page.keyboard.press("Escape");
	await page.locator("dialog.rr-dialog[open]").waitFor({ state: "detached" });
	await page.reload();
	await cards.first().waitFor();
	assert.equal(await picker.inputValue(), "1");
}

async function translatedPages(page) {
	for (const path of [
		"/music",
		"/music/kivi-baar",
		"/music/releases/12-liitrit",
		"/music/releases/parnu-tartu-mixtape",
		"/blog",
		"/blog/building-nigol-ee",
		"/blog/what-happens-when-you-type-nigol-ee",
		"/blog/cd-matrix-codes-guide",
		"/colophon",
		"/digital-art",
		"/network",
		"/physical-media",
		"/records",
		"/records/artists",
		"/records/artists/Eminem",
		"/records/shelves/mobb-deep",
		"/records/lana-del-rey-ocean-blvd-vinyl-5553396",
		"/missing-page-test"
	]) {
		const res = await page.goto("/et" + path);
		assert.equal(
			res.status(),
			path === "/missing-page-test" ? 404 : 200,
			path
		);
		await page.locator("main h1").first().waitFor();
		await page.evaluate(axe.source);
		await scan(page, "/et" + path);
		assert.equal(await page.locator("html").getAttribute("lang"), "et");
		assert.equal(
			await page
				.locator(".language-switch a")
				.getAttribute("href")
				.then(h => new URL(h, page.url()).pathname),
			path
		);
		const links = await page.evaluate(() =>
			Array.from(document.links)
				.filter(
					a =>
						a.origin === location.origin &&
						!a.closest(".language-switch") &&
						!/^\/(et|api|images|plinth|_next|collection-design)(\/|$)/.test(
							a.pathname
						)
				)
				.map(a => a.pathname)
		);
		assert.deepEqual(links, [], "Untranslated internal links on " + path);
		if (path === "/network") {
			const top = () =>
				page.locator(".network-pager").evaluate(el => el.offsetTop);
			const initial = await top();
			for (const button of await page
				.locator(".network-choices button")
				.all()) {
				await button.click();
				assert.equal(await top(), initial);
			}
		}
		if (path === "/digital-art")
			assert.equal(await page.locator(".verse p").count(), 4);
		if (path === "/blog/cd-matrix-codes-guide") await cdGuide(page);
		if (path === "/records" || path.startsWith("/blog/")) {
			await page.emulateMedia({ media: "print" });
			assert.equal(await page.locator(".print-origin").isVisible(), true);
			await page.emulateMedia({ media: "screen" });
		}
	}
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
		"/blog",
		"/blog/building-nigol-ee",
		"/network",
		"/blog/what-happens-when-you-type-nigol-ee",
		"/blog/cd-matrix-codes-guide",
		"/et",
		"/colophon",
		"/physical-media",
		"/records",
		"/records/shelves/mobb-deep",
		"/music/releases/12-liitrit",
		"/music/releases/parnu-tartu-mixtape"
	]) {
		const response = await page.goto(path);
		assert.equal(response.status(), 200, path);
		await page.evaluate(axe.source);
		if (path === "/") {
			await search(page);
			await terminal(page);
			await musicNavigation(page);
		} else if (path === "/physical-media") {
			await shelf(page, columns);
			await coverWall(page);
		} else await scan(page, path);
		if (path === "/blog/what-happens-when-you-type-nigol-ee")
			await article(page);
		if (path === "/blog/cd-matrix-codes-guide") await cdGuide(page);
		if (
			path === "/blog/what-happens-when-you-type-nigol-ee" ||
			path === "/blog/cd-matrix-codes-guide" ||
			path === "/records" ||
			path === "/blog/building-nigol-ee"
		) {
			await page.emulateMedia({ media: "print" });
			assert.equal(await page.locator(".site-header").isVisible(), false);
			assert.equal(await page.locator(".print-origin").isVisible(), true);
			await page.emulateMedia({ media: "screen" });
		}
		if (path === "/et") await languages(page);
		if (path === "/network") await network(page);
		if (path === "/records") await checkArtistLinks(page);
		if (path === "/digital-art") {
			assert.equal(await page.locator(".verse p").count(), 4);
			assert.equal(
				await page.locator(".verse :is(button,a,header)").count(),
				0
			);
		}
		if (path === "/colophon")
			assert(
				await page.evaluate(() => {
					const [build, checks] = document.querySelectorAll(
						".build-sections section"
					);
					return (
						build.getBoundingClientRect().bottom <=
						checks.getBoundingClientRect().top
					);
				})
			);
		assert.deepEqual(errors, [], path);
	}
	await translatedPages(page);
	assert.deepEqual(errors, [], "Estonian page runtime and CSP");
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
