import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { catalogue, publicOrigin, allowed } from "./health-checks.mjs";
import { inspect } from "./health-http.mjs";

const require = createRequire(import.meta.url);
const { parse } = require("next/dist/compiled/node-html-parser");
const live = process.argv[2] === "--live";
const origin = live ? publicOrigin : process.argv[2];
if (!live)
	assert(
		/^http:\/\/127\.0\.0\.1:\d+$/.test(origin),
		"Pass a local production build or --live"
	);
const issues = [],
	destinations = new Map(),
	cooldown = new Set(),
	skipped = [];
const counts = {
	pages: 0,
	covers: 0,
	links: 0,
	images: 0,
	cards: 0,
	skipped: 0
};
function report(type, reason, where) {
	issues.push({ type, reason, where });
}
function safeLabel(url) {
	// Never include query values, credentials or uploaded media IDs in reports.
	return (
		(url.origin === publicOrigin ? "" : url.hostname) +
		url.pathname.replace(
			/\/api\/collection-art\/.*/,
			"/api/collection-art/…"
		)
	);
}
function add(raw, kind, page) {
	if (!raw || /^(?:mailto:|tel:|#)/i.test(raw)) return;
	let url;
	try {
		url = new URL(raw, publicOrigin + page);
		if (url.origin === publicOrigin && url.pathname === "/_next/image")
			url = new URL(url.searchParams.get("url"), publicOrigin);
	} catch {
		return report("error", "Invalid " + kind + " URL", page);
	}
	if (kind === "link" && url.origin === publicOrigin) return;
	if (!allowed(url))
		return report(
			"review",
			"Unapproved " + kind + " destination",
			page + " → " + url.hostname
		);
	if (url.pathname.endsWith("/placeholder.jpg"))
		report("error", "Placeholder artwork", page);
	url.hash = "";
	const prev = destinations.get(url.href);
	if (!prev || kind === "wide" || prev.kind === "link")
		destinations.set(url.href, { url, kind, page });
}

async function pool(items, limit, task) {
	const queue = items.values();
	await Promise.all(
		Array.from({ length: limit }, async () => {
			for (const item of queue) await task(item);
		})
	);
}

async function read(path) {
	const url = new URL(path, origin);
	assert.equal(url.origin, origin);
	for (let i = 0; i < 2; i++) {
		try {
			const response = await fetch(url, {
				redirect: "error",
				signal: AbortSignal.timeout(15000)
			});
			if (response.status === 200) return await response.text();
			await response.body?.cancel();
			if (response.status === 429 || i === 1) break;
		} catch {
			if (i === 1) break;
		}
		await wait(800);
	}
	throw Error("Could not verify public page " + url.pathname);
}
async function sitemap(path) {
	const data = await read(path);
	const urls = [...data.matchAll(/<loc>(.*?)<\/loc>/g)].map(
		m => new URL(m[1])
	);
	assert(
		urls.length > 0 && urls.every(url => url.origin === publicOrigin),
		"Invalid sitemap " + path
	);
	return urls.map(url => url.pathname);
}

async function checkPage(path, fetchCard = true) {
	const page = parse(await read(path));
	counts.pages++;
	// The collection heading can arrive in a streamed segment outside main.
	if (page.querySelectorAll("h1").length !== 1)
		report("error", "Expected one page heading", path);
	const meta = key =>
		page
			.querySelector(
				'meta[property="' + key + '"],meta[name="' + key + '"]'
			)
			?.getAttribute("content")
			?.trim();
	const image = meta("og:image");
	const wide = meta("twitter:card") === "summary_large_image";
	if (
		!image ||
		!image.startsWith(publicOrigin + "/") ||
		image !== meta("twitter:image") ||
		!meta("og:title") ||
		!meta("twitter:title") ||
		!meta("og:image:alt") ||
		!meta("twitter:image:alt") ||
		(!wide && meta("twitter:card") !== "summary")
	)
		report("error", "Missing or inconsistent sharing metadata", path);
	else if (fetchCard) add(image, wide ? "wide" : "card", path);
	for (const a of page.querySelectorAll("a[href]"))
		add(a.getAttribute("href"), "link", path);
	for (const img of page.querySelectorAll("img[src]"))
		add(img.getAttribute("src"), "image", path);
	if (/^\/records\/[^/]+$/.test(path) && path !== "/records/artists") {
		const cover = page
			.querySelector(".rr-detail-art img")
			?.getAttribute("src");
		if (!cover) report("error", "Missing record artwork", path);
		else counts.covers++;
	}
}

async function main() {
	const core = await sitemap("/sitemap.xml");
	const records = await sitemap("/records/sitemap.xml");
	const et = await sitemap("/et/records/sitemap.xml");
	const partners = new Set(et);
	if (
		et.length !== records.length ||
		records.some(page => !partners.has("/et" + page))
	)
		report("error", "Unpaired record URLs", "sitemaps");
	const copies = JSON.parse(await read("/api/collection-preview")).counts;
	const total = copies.cd + copies.vinyl + copies.mixed;
	let rows;
	if (live) {
		// Read only the published projection. A disabled viewer or unavailable
		// public feed must never fall back to auditing old fixture IDs.
		try {
			rows = JSON.parse(await read("/api/shelves/v1")).items;
			assert(Array.isArray(rows));
		} catch {
			report(
				"review",
				"Public ID feed unavailable. Identity checks incomplete.",
				"/api/shelves/v1"
			);
		}
	} else rows = require("../data/generated/publishedCollection.json");
	if (Array.isArray(rows)) {
		issues.push(...catalogue(rows));
		for (const format of ["cd", "vinyl", "mixed"]) {
			if (
				rows.filter(r => r?.format === format).length !== copies[format]
			)
				report(
					"error",
					"Mismatched " + format + " count",
					"public shelf and homepage"
				);
		}
	}
	const index = JSON.parse(await read("/api/search")).filter(
		row => row.kind === "Record"
	);
	const entries = new Set(
		records.filter(path => /^\/records\/[^/]+$/.test(path))
	);
	if (
		!entries.size ||
		new Set(index.map(r => r.href)).size !== index.length ||
		entries.size !== index.length ||
		index.some(r => !entries.has(r.href)) ||
		index.reduce((n, r) => n + r.copies.length, 0) !== total
	)
		report(
			"error",
			"Catalogue, search and sitemap totals disagree",
			"public records"
		);
	const shelves = records.filter(path =>
		path.startsWith("/records/shelves/")
	);
	// Every release contributes its links, cover and metadata. Check actual
	// image bytes for a rotating record card and all main and shelf cards.
	assert(entries.size > 0, "No records to sample");
	const sample = [...entries][
		Math.floor(Date.now() / 604800000) % entries.size
	];
	const pages = new Set([
		...core,
		...shelves,
		...shelves.map(p => "/et" + p),
		...entries,
		"/et" + sample
	]);
	await pool(pages, live ? 2 : 4, async path => {
		try {
			await checkPage(path, !entries.has(path) || path === sample);
		} catch {
			report("error", "Unable to check page", path);
		}
		if (live) await wait(150);
	});
	const dest = [...destinations.values()];
	const groups = Object.groupBy(dest, item => item.url.hostname);
	await pool(Object.values(groups), 4, async group => {
		// One request at a time per provider. Stop on a rate limit.
		for (const { url, kind, page } of group) {
			const local = url.origin === publicOrigin;
			if ((!live && !local) || cooldown.has(url.hostname)) {
				counts.skipped++;
				if (live)
					skipped.push({
						page,
						destination: safeLabel(url),
						provider: url.hostname
					});
				continue;
			}
			const category =
				kind === "link"
					? "links"
					: kind === "image"
					? "images"
					: "cards";
			counts[category]++;
			const get = live
				? fetch
				: (u, init) => {
						assert.equal(u.origin, publicOrigin);
						return fetch(origin + u.pathname + u.search, init);
				  };
			const result = await inspect(url, kind, get);
			if (result.type !== "ok") {
				const where = page + " → " + safeLabel(url);
				report(
					local && kind !== "link" ? "error" : result.type,
					result.reason,
					where
				);
				if (/HTTP (?:429|403|999)/.test(result.reason))
					cooldown.add(url.hostname);
			}
			if (live) await wait(local ? 140 : 300);
		}
	});
	counts.copies = total;
	counts.idRows = Array.isArray(rows) ? rows.length : null;
}
try {
	await main();
} catch (e) {
	if (
		e instanceof assert.AssertionError ||
		e.message.startsWith("Could not verify public page ")
	)
		console.error(e.message.split("\n")[0].slice(0, 130));
	report(
		"error",
		"Required public data unavailable or invalid",
		"scan incomplete"
	);
}
const errors = issues.filter(x => x.type === "error").length;
const review = issues.filter(x => x.type === "review").length;
issues.sort((a, b) => a.where.localeCompare(b.where));
const summary = [
	"### " + (live ? "Public website" : "Local fixture") + " health",
	"",
	counts.pages +
		" pages · " +
		counts.covers +
		" record covers found · " +
		counts.images +
		" images checked · " +
		counts.cards +
		" share images checked · " +
		counts.links +
		" external links checked · " +
		counts.skipped +
		" requests skipped",
	"",
	(counts.idRows ?? "Unknown") +
		" ID rows · " +
		(counts.copies ?? "Unknown") +
		" public copies · " +
		errors +
		" errors · " +
		review +
		" to review",
	"",
	live
		? "Two matching 404 or 410 responses indicate a missing destination. Temporary provider failures and restricted access need review."
		: "External requests excluded. Sample inventory only.",
	"",
	"| Status | Finding | Source → destination |",
	"| --- | --- | --- |"
];
const escape = s => s.replace(/[^a-zA-Z0-9._/%=:+, →~-]/gu, " ").slice(0, 235);
for (const { type, reason, where } of issues.slice(0, 60))
	summary.push(
		"| " + type + " | " + escape(reason) + " | " + escape(where) + " |"
	);
if (!issues.length) summary.push("| OK | No issues detected | |");
if (issues.length > 60) summary.push("", "See health.json for all findings.");
if (skipped.length) {
	summary.push("", "Skipped after a provider block or rate limit", "");
	for (const [provider, items] of Object.entries(
		Object.groupBy(skipped, s => s.provider)
	)) {
		summary.push("- " + provider + " (" + items.length + ")");
	}
	summary.push("", "See health.json for each skipped destination.");
}
const reportText = summary.join("\n") + "\n";
await mkdir("quality/results", { recursive: true });
await writeFile(
	"quality/results/health.json",
	JSON.stringify({ live, counts, issues, skipped }, null, 2)
);
await writeFile("quality/results/health.md", reportText);
console.log(reportText);
if (process.env.GITHUB_STEP_SUMMARY)
	await appendFile(process.env.GITHUB_STEP_SUMMARY, reportText);
if (review)
	console.log(
		"::warning::Review " +
			review +
			" inconclusive or conflicting results in the health report."
	);
if (errors) process.exitCode = 1;
