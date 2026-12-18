import { allowed, publicOrigin } from "./health-checks.mjs";

const imageHosts = new Set([
	"i.scdn.co",
	"i.discogs.com",
	"coverartarchive.org"
]);
const englishPath = path => path.replace(/^\/et(?=\/|$)/, "") || "/";
const estonianPath = path => (path === "/" ? "/et" : "/et" + path);
export function isRelease(path) {
	const en = englishPath(path);
	return /^\/records\/[^/]+$/.test(en) && en !== "/records/artists";
}

export function sitemapPaths(xml) {
	const entries = [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)];
	if (!entries.length || entries.length !== xml.match(/<url>/g)?.length)
		throw new Error("Invalid sitemap entries");
	return entries.map(([, raw]) => {
		const url = new URL(raw);
		if (
			url.origin !== publicOrigin ||
			!allowed(url) ||
			url.search ||
			url.hash ||
			url.pathname.startsWith("//")
		)
			throw new Error("Invalid sitemap URL");
		return url.pathname;
	});
}

export function pagePlan(core, records, et, now = Date.now()) {
	const paths = [...core, ...records, ...et];
	const pages = new Set(paths);
	const issues = [];
	if (paths.length !== pages.size) issues.push("Duplicate sitemap URLs");
	const partners = new Set(et);
	if (
		partners.size !== records.length ||
		records.some(p => !partners.has(estonianPath(p)))
	)
		issues.push("Unpaired record URLs");
	const main = new Set(core);
	if (
		core.some(p => {
			const en = englishPath(p);
			return !main.has(en) || !main.has(estonianPath(en));
		})
	)
		issues.push("Unpaired main URLs");

	// Only the extra image request rotates. Both HTML pages are always read.
	const releases = records.filter(isRelease);
	if (!releases.length) issues.push("No records to sample");
	const week = Math.floor(now / (7 * 24 * 60 * 60 * 1000));
	const sample = releases.length ? releases[week % releases.length] : null;
	const fetchCard = path => !isRelease(path) || englishPath(path) === sample;
	return { pages, issues, fetchCard };
}

// Search returns unprefixed paths in both languages. The UI adds /et.
export function matchesSearch(index, paths, total) {
	if (!Array.isArray(index)) return false;
	const expected = new Set(paths.map(englishPath));
	const seen = new Set();
	let copies = 0;
	for (const item of index) {
		if (!expected.has(item?.href) || seen.has(item.href)) return false;
		seen.add(item.href);
		if (isRelease(item.href)) {
			if (
				item.kind !== "Record" ||
				!Array.isArray(item.copies) ||
				!item.copies.length
			)
				return false;
			copies += item.copies.length;
		} else {
			const kind = item.href.startsWith("/records/artists/")
				? "Artist"
				: "Page";
			if (item.kind !== kind) return false;
		}
	}
	return seen.size === expected.size && copies === total;
}

export function languageErrors(page, path) {
	const errors = [];
	const en = englishPath(path);
	const et = estonianPath(en);
	if (
		page.querySelector("html")?.getAttribute("lang") !==
		(path === en ? "en" : "et")
	)
		errors.push("Incorrect page language");
	function pointsTo(selector, target) {
		const tags = page.querySelectorAll(selector);
		const href = tags[0]?.getAttribute("href");
		return (
			tags.length === 1 &&
			URL.canParse(href) &&
			new URL(href).href === publicOrigin + target
		);
	}
	if (!pointsTo('link[rel="canonical"]', path))
		errors.push("Incorrect canonical URL");
	for (const [locale, target] of Object.entries({
		en,
		et,
		"x-default": en
	})) {
		if (
			!pointsTo(
				'link[rel="alternate"][hreflang="' + locale + '"]',
				target
			)
		)
			errors.push("Incorrect " + locale + " alternate");
	}
	return errors;
}

export function validShareImage(raw, path, wide) {
	if (!URL.canParse(raw)) return false;
	const url = new URL(raw);
	if (!allowed(url)) return false;
	if (url.origin === publicOrigin) return true;
	// Artist summaries reuse the cover. Generated wide cards remain local.
	return (
		!wide &&
		englishPath(path).startsWith("/records/artists/") &&
		imageHosts.has(url.hostname)
	);
}
