import assert from "node:assert/strict";
import { readFile, writeFile, mkdir, appendFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { setupPage } from "./browser.mjs";

const origin = process.argv[2];
const results = "quality/results";
const targets = JSON.parse(
	await readFile(new URL("budgets.json", import.meta.url))
);
const median = values => values.toSorted((a, b) => a - b)[1];
assert(Object.keys(targets).length && targets["/"], "Missing route budgets");
for (const [path, budget] of Object.entries(targets)) {
	assert(
		/^\/(?!\/)/.test(path) &&
			new URL(path, origin).origin === new URL(origin).origin
	);
	for (const name of ["lcpMs", "cls", "jsKiB", "initialKiB"])
		assert(
			Number.isFinite(budget[name]) && budget[name] > 0,
			"Invalid " + name + " budget for " + path
		);
}

async function load(browser, path) {
	const page = await setupPage(browser, origin, { width: 390, height: 844 });
	try {
		await page.addInitScript(() => {
			const metrics = { lcp: null, cls: 0 };
			window.lab = metrics;
			const content = new PerformanceObserver(list => {
				metrics.lcp = list.getEntries().at(-1).startTime;
			});
			content.observe({
				type: "largest-contentful-paint",
				buffered: true
			});
			let first = 0,
				previous = 0,
				sum = 0;
			const layout = new PerformanceObserver(list => {
				for (const entry of list.getEntries()) {
					if (entry.hadRecentInput) continue;
					if (
						!sum ||
						entry.startTime - previous >= 1000 ||
						entry.startTime - first >= 5000
					) {
						sum = 0;
						first = entry.startTime;
					}
					sum += entry.value;
					previous = entry.startTime;
					metrics.cls = Math.max(metrics.cls, sum);
				}
			});
			layout.observe({ type: "layout-shift", buffered: true });
		});
		const response = await page.goto(path);
		assert.equal(
			new URL(response.url()).pathname,
			path,
			"Unexpected redirect"
		);
		assert.equal(response.status(), 200, path);
		await page.locator("main h1").first().waitFor();
		await page.evaluate(() => document.fonts.ready);
		await page.waitForFunction(() => window.lab.lcp !== null);
		// One fixed observation window after load. No interaction or scrolling.
		await page.waitForTimeout(1000);
		const metrics = await page.evaluate(() => {
			const nav = performance.getEntriesByType("navigation")[0];
			let bytes = nav.decodedBodySize;
			let script = 0;
			for (const resource of performance.getEntriesByType("resource")) {
				const url = new URL(resource.name);
				if (
					url.origin !== location.origin ||
					!url.pathname.startsWith("/_next/static/")
				)
					continue;
				if (url.pathname.endsWith(".js"))
					script += resource.decodedBodySize;
				bytes += resource.decodedBodySize;
			}
			return {
				lcpMs: Math.round(window.lab.lcp),
				cls: Number(window.lab.cls.toFixed(4)),
				jsKiB: Math.ceil(script / 1024),
				initialKiB: Math.ceil(bytes / 1024)
			};
		});
		assert(
			metrics.jsKiB > 0 && metrics.initialKiB > metrics.jsKiB,
			path + " resource timing unavailable"
		);
		return metrics;
	} finally {
		await page.close();
	}
}

const summary = [
	"### Route performance · Chromium lab, mobile",
	"",
	"Median of three cold contexts per URL. Values show measured usage / budget.",
	"",
	"| Path | JS KiB | HTML + static KiB | LCP ms | CLS | Result |",
	"| --- | ---: | ---: | ---: | ---: | --- |"
];
const details = {};
await mkdir(results, { recursive: true });
const browser = await chromium.launch({
	chromiumSandbox: true,
	executablePath: process.env.CHROME_PATH
});
try {
	for (const [route, budget] of Object.entries(targets)) {
		for (const path of [route, route === "/" ? "/et" : "/et" + route]) {
			const runs = [];
			for (let i = 0; i < 3; i++) runs.push(await load(browser, path));
			const metrics = Object.fromEntries(
				Object.keys(runs[0]).map(k => [k, median(runs.map(r => r[k]))])
			);
			const over = [];
			for (const [name, value] of Object.entries(metrics)) {
				if (value > budget[name]) {
					over.push(name);
					const hard = name === "jsKiB" || name === "initialKiB";
					console.log(
						"::" +
							(hard ? "error" : "warning") +
							"::" +
							path +
							" " +
							name +
							" " +
							value +
							" exceeds " +
							budget[name]
					);
					if (hard) process.exitCode = 1;
				}
			}
			const columns = ["jsKiB", "initialKiB", "lcpMs", "cls"].map(
				k => metrics[k] + " / " + budget[k]
			);
			const line =
				"| " +
				path +
				" | " +
				columns.join(" | ") +
				" | " +
				(over.join(", ") || "OK") +
				" |";
			console.log(line);
			summary.push(line);
			details[path] = { runs, metrics, budget, over };
		}
	}
} finally {
	await browser.close();
}
summary.push(
	"",
	"Decoded HTML and Next static resources, including JavaScript. Excludes remote covers, API data and the image optimizer. Timing and visual stability are warnings. Byte limits are required.",
	"",
	"### Real visits",
	"",
	"Unavailable in CI. Review production aggregates separately with `node quality/field.mjs`. Lab results cannot establish real-visit performance.",
	""
);
await writeFile(
	results + "/performance.json",
	JSON.stringify(details, null, 2)
);
await writeFile(results + "/performance.md", summary.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY)
	await appendFile(process.env.GITHUB_STEP_SUMMARY, summary.join("\n"));
