import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { setupPage } from "./browser.mjs";

const [base, candidate] = process.argv.slice(2);
const results = "quality/results/visual";
const summary = [
	"### Visual comparison",
	"",
	"| Page | Width | Changed pixels |",
	"| --- | ---: | ---: |"
];
const views = [
	["home", "/"],
	["music", "/music"],
	["art", "/digital-art"],
	["collection", "/physical-media"],
	[
		"filtered",
		"/physical-media?format=cd&sort=artist&shelfStart=0#collection",
		"#collection"
	],
	[
		"dialog",
		"/et/physical-media?q=completely+different&shelfStart=0#collection",
		"#collection"
	],
	["history", "/physical-media#collection-history", "#collection-history"],
	["verse", "/et/digital-art", ".verse"]
];

async function screenshot(browser, origin, viewport, path, name, section) {
	const page = await setupPage(browser, origin, viewport);
	try {
		const response = await page.goto(path);
		if (!response.ok())
			throw new Error(path + " returned " + response.status());
		if (path === "/music")
			await page.locator("#pohhu-contents [aria-current]").waitFor();
		if (path === "/physical-media")
			await page.locator(".rr-record").first().waitFor();
		if (section) {
			const anchor = page.locator(section);
			await anchor.waitFor();
			if (name === "filtered" || name === "dialog") {
				await page.waitForFunction(
					() => !location.search.includes("shelfStart")
				);
				await page
					.locator("#shelf-records .rr-record")
					.first()
					.waitFor();
			}
			await page.evaluate(() => document.fonts.ready);
			await anchor.evaluate(el =>
				el.scrollIntoView({ block: "start", behavior: "instant" })
			);
			if (name === "history")
				await page.locator(".history-plot").waitFor();
			if (name === "dialog") {
				await page
					.locator("#shelf-records .rr-record")
					.filter({ hasText: "completely different" })
					.click();
				await page
					.locator("dialog.rr-dialog[open] img")
					.first()
					.waitFor();
			}
		}
		await page.evaluate(async () => {
			await document.fonts.ready;
			await Promise.all(
				Array.from(document.images)
					.filter(
						img =>
							img.getBoundingClientRect().top < innerHeight &&
							img.getBoundingClientRect().bottom > 0 &&
							img.offsetWidth
					)
					.map(img => img.decode())
			);
		});
		return await page.screenshot({ animations: "disabled" });
	} finally {
		await page.close();
	}
}

await mkdir(results, { recursive: true });
const browser = await chromium.launch({
	chromiumSandbox: true,
	executablePath: process.env.CHROME_PATH
});
try {
	for (const viewport of [
		{ width: 390, height: 844 },
		{ width: 1366, height: 890 }
	]) {
		for (const [name, path, section] of views) {
			const before = await screenshot(
				browser,
				base,
				viewport,
				path,
				name,
				section
			);
			const after = await screenshot(
				browser,
				candidate,
				viewport,
				path,
				name,
				section
			);
			const a = PNG.sync.read(before);
			const b = PNG.sync.read(after);
			const diff = new PNG({ width: a.width, height: a.height });
			const count = pixelmatch(
				a.data,
				b.data,
				diff.data,
				a.width,
				a.height,
				{ threshold: 0.1 }
			);
			const prefix = results + "/" + name + "-" + viewport.width;
			const percent = ((100 * count) / (a.width * a.height)).toFixed(2);
			summary.push(
				`| ${name} · ${path} | ${viewport.width} | ${count} (${percent}%) |`
			);
			if (section || count) await writeFile(prefix + "-after.png", after);
			if (count) {
				await writeFile(prefix + "-before.png", before);
				await writeFile(prefix + "-diff.png", PNG.sync.write(diff));
				console.log(
					`::warning::Review ${path} at ${viewport.width}px. ${percent}% changed.`
				);
			}
		}
	}
} finally {
	await browser.close();
}
const report = summary.join("\n") + "\n\n";
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY)
	await appendFile(process.env.GITHUB_STEP_SUMMARY, report);
