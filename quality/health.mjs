import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { catalogue, publicOrigin, allowed } from "./health-checks.mjs";
import { inspect } from "./health-http.mjs";
import {
	isRelease,
	languageErrors,
	matchesSearch,
	pagePlan,
	sitemapPaths,
	validShareImage
} from "./health-pages.mjs";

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
	internalLinks = new Map(),
	directPaths = new Set(),
	cooldown = new Set(),
	skipped = [];
const counts = {
	expectedPages: 0,
	pages: 0,
	byLanguage: { en: 0, et: 0 },
	covers: 0,
	links: 0,
	internalLinks: 0,
	directLinks: 0,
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
		if (
			kind === "image" &&
			url.origin === publicOrigin &&
			url.pathname === "/_next/image"
		)
			url = new URL(url.searchParams.get("url"), publicOrigin);
	} catch {
		return report("error", "Invalid " + kind + " URL", page);
	}
	if (
		kind === "link" &&
		["www.nigol.ee", "nigol.ee"].includes(url.hostname) &&
		["http:", "https:"].includes(url.protocol) &&
		!url.username &&
		!url.password &&
		!url.port
	) {
		const key = url.origin + url.pathname;
		if (!internalLinks.has(key)) internalLinks.set(key, page);
		return;
	}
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
			if (response.status === 200) {
				if (!url.search) directPaths.add(url.pathname);
				return await response.text();
			}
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
	return sitemapPaths(await read(path));
}

async function checkInternalLinks() {
	const media = /^\/(?:images|_next\/static)\/[\w./-]+\.(?:webp|jpe?g|png|gif|avif|svg)$/i;
	counts.internalLinks = internalLinks.size;
	for (const [href, source] of internalLinks) {
		const url = new URL(href);
		const path = url.pathname;
		const where = source + " → " + safeLabel(url);
		if (
			url.origin !== publicOrigin ||
			(path !== "/" && path.endsWith("/"))
		) {
			report("review", "Internal link uses a redirect", where);
			continue;
		}
		// read() already rejected redirects for the sitemap and catalogue.
		// Only probe public media paths. Never follow arbitrary hrefs.
		if (directPaths.has(path)) counts.directLinks++;
		else if (media.test(path)) {
			try {
				const response = await fetch(origin + path, {
					redirect: "manual",
					signal: AbortSignal.timeout(15000)
				});
				await response.body?.cancel();
				if (response.status === 200) counts.directLinks++;
				else
					report("review", "Internal link HTTP " + response.status, where);
			} catch {
				report("review", "Unable to check internal link", where);
			}
			if (live) await wait(150);
		} else report("review", "Unverified internal link", where);
	}
}

async function checkPage(path, fetchCard = true) {
	const page = parse(await read(path));
	counts.pages++;
	counts.byLanguage[/^\/et(?:\/|$)/.test(path) ? "et" : "en"]++;
	for (const reason of languageErrors(page, path))
		report("error", reason, path);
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
		!validShareImage(image, path, wide) ||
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
	if (isRelease(path)) {
		const cover = page
			.querySelector(".rr-detail-art img")
			?.getAttribute("src");
		if (!cover) report("error", "Missing record artwork", path);
		else counts.covers++;
	}
}

async function checkCatalogue(records, et) {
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
	counts.copies = total;
	counts.idRows = Array.isArray(rows) ? rows.length : null;
	for (const [url, paths, label] of [
		["/api/search", records, "English catalogue"],
		["/api/search?lang=et", et, "Estonian catalogue"]
	]) {
		try {
			const index = JSON.parse(await read(url));
			if (!matchesSearch(index, paths, total))
				report(
					"error",
					"Catalogue, search and sitemap totals disagree",
					label
				);
		} catch {
			report("error", "Could not read search index", label);
		}
	}
}

async function main() {
	const core = await sitemap("/sitemap.xml");
	const records = await sitemap("/records/sitemap.xml");
	const et = await sitemap("/et/records/sitemap.xml");
	const plan = pagePlan(core, records, et);
	counts.expectedPages = plan.pages.size;
	for (const issue of plan.issues) report("error", issue, "sitemaps");
	try {
		await checkCatalogue(records, et);
	} catch {
		report(
			"error",
			"Could not verify catalogue and search",
			"public catalogue"
		);
	}
	await pool(plan.pages, live ? 2 : 4, async path => {
		try {
			await checkPage(path, plan.fetchCard(path));
		} catch {
			report("error", "Unable to check page", path);
		}
		if (live) await wait(150);
	});
	if (counts.pages !== counts.expectedPages)
		report("error", "Incomplete page coverage", "sitemaps");
	await checkInternalLinks();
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
		"/" +
		counts.expectedPages +
		" sitemap pages loaded · " +
		counts.byLanguage.en +
		" English · " +
		counts.byLanguage.et +
		" Estonian",
	"",
	counts.directLinks +
		"/" +
		counts.internalLinks +
		" internal link paths returned 200 without redirects",
	"",
	counts.covers +
		" record pages with covers · " +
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
