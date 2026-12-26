import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { mkdir, appendFile, writeFile } from "node:fs/promises";
import { chromium, firefox, webkit } from "playwright-core";
import { loopbackTLS } from "./loopback.mjs";
import { setupPage } from "./browser.mjs";

const snapshot = createRequire(import.meta.url)(
	"../data/generated/publishedCollection.json"
);
const local = process.argv[2];
const results = "quality/results";
await mkdir(results, { recursive: true });

// 1366 × 890 physical pixels at 200% page zoom. Resizing the CSS viewport
// as well as doubling DPR exercises reflow. Pinch zoom alone does not.
const screens = [
	{ name: "desktop", width: 1366, height: 890 },
	{ name: "phone", width: 390, height: 844 },
	{ name: "zoom", width: 683, height: 445, deviceScaleFactor: 2 },
	{
		name: "contrast",
		width: 1024,
		height: 768,
		forcedColors: "active",
		contrast: "more"
	}
];

async function layout(page, label) {
	const problem = await page.evaluate(async () => {
		await document.fonts.ready;
		const root = document.documentElement;
		if (root.scrollWidth > root.clientWidth + 1)
			return "page overflows by " + (root.scrollWidth - root.clientWidth);
		for (const el of document.querySelectorAll(
			".primary-nav a,.language-switch a,.search-trigger, .rr-pager, dialog[open]"
		)) {
			const r = el.getBoundingClientRect();
			if (
				r.left < -1 ||
				r.right > innerWidth + 1 ||
				el.scrollWidth > el.clientWidth + 1
			)
				return el.className + " clipped";
		}
		return null;
	});
	assert.equal(problem, null, label + " / " + problem);
}

async function focused(locator) {
	const problem = await locator.evaluate(async node => {
		await new Promise(resolve =>
			requestAnimationFrame(() => requestAnimationFrame(resolve))
		);
		if (document.activeElement !== node)
			return "focus moved to " + document.activeElement?.className;
		const rect = (
			node.querySelector("strong") || node
		).getBoundingClientRect();
		const x = rect.left + rect.width / 2,
			y = rect.top + rect.height / 2;
		const hit = document.elementFromPoint(x, y);
		if (!node.contains(hit))
			return "obscured by " + (hit?.className ?? "viewport edge");
		if (
			!node.matches(":focus-visible") ||
			getComputedStyle(node).outlineStyle === "none"
		)
			return "no visible keyboard focus";
		return null;
	});
	assert.equal(problem, null, locator.toString() + " / " + problem);
}

async function open(page, path) {
	const response = await page.goto(path);
	assert.equal(response.status(), 200, path);
	await page.locator("main h1").first().waitFor();
	await layout(page, path);
}

async function navigation(page, screen) {
	await open(page, "/");
	const prefs = await page.evaluate(() => ({
		motion: matchMedia("(prefers-reduced-motion: reduce)").matches,
		contrast: matchMedia("(forced-colors: active)").matches,
		scale: devicePixelRatio,
		width: innerWidth
	}));
	assert.equal(prefs.motion, true);
	if (screen.forcedColors) assert.equal(prefs.contrast, true);
	if (screen.deviceScaleFactor) {
		assert.equal(prefs.scale, 2);
		assert.equal(prefs.width, screen.width);
	}
	await page.keyboard.press("Tab");
	const skip = page.locator(".skip-link");
	await focused(skip);
	await page.keyboard.press("Enter");
	await page.waitForFunction(() => location.hash === "#main-content");
	await page.locator("main:focus").waitFor();
	const trigger = page.locator(".search-trigger");
	await trigger.press("Control+k");
	const dialog = page.locator("dialog.site-finder[open]");
	const field = dialog.getByRole("combobox");
	await field.waitFor();
	assert(await field.evaluate(e => document.activeElement === e));
	await field.fill("XXXTENTACION");
	const hits = dialog.getByRole("option");
	await hits.nth(1).waitFor();
	await page.keyboard.press("ArrowDown");
	assert.equal(await hits.nth(1).getAttribute("aria-selected"), "true");
	await layout(page, "search");
	await page.keyboard.press("Escape");
	await dialog.waitFor({ state: "detached" });
	await focused(trigger);
	await page.locator('.primary-nav [href="/music"]').press("Enter");
	await page.waitForFunction(() => location.pathname === "/music");
	await page.locator("#pohhu-contents [aria-current]").waitFor();
	await page.evaluate(() => document.fonts.ready);
	const visible = await page.evaluate(() => {
		const head = document
			.querySelector(".site-header")
			.getBoundingClientRect();
		const title = document.querySelector("main h1").getBoundingClientRect();
		return title.top >= head.bottom - 1 && title.top < innerHeight;
	});
	assert(visible, "music heading under header");
	await layout(page, "music");
	await open(page, "/et/network");
	const svg = page.locator("#network-scene svg");
	await svg.waitFor();
	assert.equal(
		await svg.evaluate(el => el.getAnimations({ subtree: true }).length),
		0,
		"motion was not reduced"
	);
	await page.locator(".network-choices button").last().press("Enter");
	await page
		.locator(
			'.network-choices button:last-child[aria-pressed="true"],.network-choices button:last-child[aria-current]'
		)
		.first()
		.waitFor();
	await layout(page, "walkthrough");
}

async function collection(page) {
	// Fail both the optimized CDN thumbnail and the source. Keep the actual
	// long title from the public fixture so the dialog and card agree.
	const target = snapshot.find(row =>
		row.title.includes("completely different")
	);
	const failed = new Set();
	await page.route(/.*/, r => {
		const u = new URL(r.request().url());
		const image = u.searchParams.get("url") || u.href;
		if (r.request().resourceType() === "image" && image === target.image) {
			failed.add(u.pathname === "/_next/image" ? "optimized" : "source");
			return r.fulfill({ status: 404, body: "" });
		}
		return r.fallback();
	});

	await open(page, "/physical-media?format=cd&shelfStart=0#collection");
	const cards = page.locator("#shelf-records .rr-record");
	await cards.first().waitFor();
	await page.waitForFunction(() => !location.search.includes("shelfStart"));
	const pagers = page.locator("nav.rr-pager");
	assert.equal(await pagers.count(), 2);
	const titles = () => cards.locator("strong").allTextContents();
	const start = await titles();
	assert(start.length >= 6);
	for (const [which, move, goal] of [
		[0, "Next", 2],
		[1, "Previous", 1]
	]) {
		const pager = pagers.nth(which);
		const control = pager.getByRole("button", {
			name: move + " shelf page"
		});
		await control.evaluate(el =>
			el.scrollIntoView({ block: "center", behavior: "instant" })
		);
		await control.press("Enter");
		await page.waitForFunction(
			n =>
				[...document.querySelectorAll(".rr-pager select")].every(
					s => s.value === String(n)
				),
			goal
		);
		if (goal === 2) assert.notDeepEqual(await titles(), start);
		else assert.deepEqual(await titles(), start);
		await layout(page, "pager " + which);
	}
	// Tab in from the top pager. The sticky header must leave the focus
	// ring visible, including after closing a record with Escape.
	const next = pagers
		.first()
		.getByRole("button", { name: "Next shelf page" });
	await next.evaluate(el =>
		el.scrollIntoView({ block: "center", behavior: "instant" })
	);
	await next.focus();
	await page.keyboard.press("Tab");
	const first = cards.first();
	await focused(first);
	await page.keyboard.press("Enter");
	const modal = page.locator("dialog.rr-dialog[open]");
	await modal.waitFor();
	assert(await modal.evaluate(d => d.contains(document.activeElement)));
	await page.keyboard.press("Tab");
	assert(await modal.evaluate(d => d.contains(document.activeElement)));
	await page.keyboard.press("ArrowRight");
	await page.waitForFunction(
		t => document.getElementById("rr-detail-title")?.textContent === t,
		start[1]
	);
	await page.keyboard.press("ArrowLeft");
	await page.waitForFunction(
		t => document.getElementById("rr-detail-title")?.textContent === t,
		start[0]
	);
	await page.keyboard.press("Escape");
	await modal.waitFor({ state: "detached" });
	await page.waitForFunction(
		() =>
			document.activeElement ===
			document.querySelector("#shelf-records .rr-record")
	);
	await focused(first);

	const input = page.getByRole("searchbox", {
		name: "Find an artist or record"
	});
	await input.fill("completely different");
	const long = cards.filter({ hasText: "completely different" }).first();
	await long.waitFor();
	await long.scrollIntoViewIfNeeded();
	const title = await long.locator("strong").innerText();
	assert(title.length > 50);
	await long
		.locator('img[src="/images/physical-media/covers/placeholder.jpg"]')
		.waitFor();
	assert.deepEqual(failed, new Set(["optimized", "source"]));
	await long.locator("img").evaluate(img => img.decode());
	await long.press("Enter");
	await modal.waitFor();
	assert.equal(await modal.locator("#rr-detail-title").textContent(), title);
	await layout(page, "long title and missing cover");
	await page.keyboard.press("Escape");
	await modal.waitFor({ state: "detached" });
}

async function winterMotion(page) {
	// Exercise the seasonal header even when CI runs in summer.
	await page.clock.setFixedTime(new Date("2026-12-26T12:00:00Z"));
	await open(page, "/");
	const flake = page.locator(".winter-mark");
	assert.equal(await flake.evaluate(el => el.getAnimations().length), 0);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	const travel = await flake.evaluate(async el => {
		// Track the centre so rotation and scaling alone cannot pass.
		const end = performance.now() + 3000;
		let low = Infinity;
		let high = -Infinity;
		do {
			await new Promise(resolve => requestAnimationFrame(resolve));
			const rect = el.getBoundingClientRect();
			const y = rect.top + rect.height / 2;
			low = Math.min(low, y);
			high = Math.max(high, y);
		} while (high - low < 7 && performance.now() < end);
		return high - low;
	});
	assert(travel >= 7, "Snowflake moved only " + travel + "px");
}

const tls = await loopbackTLS(local);
try {
	const rows = [
		"### Browsing checks",
		"",
		"| Engine | Screen | Result |",
		"| --- | --- | --- |"
	];
	for (const engine of [chromium, firefox, webkit]) {
		const name = engine.name();
		const browser = await engine.launch(
			engine === chromium
				? {
						chromiumSandbox: true,
						executablePath: process.env.CHROME_PATH
				  }
				: {}
		);
		try {
			for (const screen of screens) {
				if (screen.forcedColors && engine !== chromium) continue;
				const { name: label, width, height, ...options } = screen;
				const page = await setupPage(
					browser,
					tls.url,
					{ width, height },
					{ ...options, ignoreHTTPSErrors: true }
				);
				const errors = [];
				page.on("pageerror", err => errors.push(err.message));
				await page.exposeFunction("blockedByCsp", rule =>
					errors.push("Blocked " + rule)
				);
				await page.addInitScript(() =>
					document.addEventListener("securitypolicyviolation", ev =>
						window.blockedByCsp(ev.effectiveDirective)
					)
				);
				const test = name + " " + label;
				console.log("Checking", test);
				try {
					await navigation(page, screen);
					await collection(page);
					if (label === "desktop" || label === "phone")
						await winterMotion(page);
					assert.deepEqual(errors, []);
					rows.push(
						"| " +
							name +
							" " +
							browser.version() +
							" | " +
							label +
							" | Passed |"
					);
					if (label === "contrast" || label === "zoom")
						await page.screenshot({
							path: results + "/" + name + "-" + label + ".png"
						});
				} catch (err) {
					console.error(test, err, errors);
					await page
						.screenshot({
							path:
								results +
								"/" +
								name +
								"-" +
								label +
								"-failure.png"
						})
						.catch(() => {});
					rows.push("| " + name + " | " + label + " | Failed |");
					process.exitCode = 1;
				} finally {
					await page.close();
				}
			}
		} finally {
			await browser.close();
		}
	}
	const report =
		rows.join("\n") +
		"\n\nZoom uses the CSS viewport and pixel ratio of a 1366 × 890 display at 200%. Contrast uses Chromium forced colors. Navigation and collection checks use reduced motion. Desktop and phone also check the winter mark with motion on and off.\n";
	await writeFile(results + "/journeys.md", report);
	console.log(report);
	if (process.env.GITHUB_STEP_SUMMARY)
		await appendFile(process.env.GITHUB_STEP_SUMMARY, report);
} finally {
	tls.close();
}
