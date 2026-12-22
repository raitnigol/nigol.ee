import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { cspHash } from "../src/lib/contentSecurity.mjs";

const { parse } = createRequire(import.meta.url)(
	"next/dist/compiled/node-html-parser"
);

// Fetch from the selected deployment, even when its metadata points to production.
const origin = "https://www.nigol.ee";
const target = new URL(process.argv[2] ?? origin);
const shelf = "/records/shelves/mobb-deep";
const cards = {
	"/": "/profile.png",
	"/network": "/network.png",
	"/blog/what-happens-when-you-type-nigol-ee": "/network.png",
	"/music": "/music.png",
	"/digital-art": "/digital-art.png",
	"/blog/building-nigol-ee": "/blog.png",
	"/blog/cd-matrix-codes-guide": "/collection.png",
	"/physical-media": "/collection.png"
};

const translated = path => (path === "/" ? "/et" : "/et" + path);
for (const [path, image] of Object.entries(cards)) {
	cards[translated(path)] = path === "/" ? "/et.png" : "/et" + image;
}

async function get(path, type) {
	const response = await fetch(new URL(path, target), {
		redirect: "error",
		signal: AbortSignal.timeout(30000)
	});
	assert.equal(
		response.status,
		200,
		`${path} returned HTTP ${response.status}`
	);
	const mime = response.headers.get("content-type")?.split(";")[0];
	assert.equal(mime, type, `${path} expected ${type}, got ${mime}`);
	return response;
}

function checkPolicy(response, page) {
	const policy = response.headers.get("content-security-policy") ?? "";
	assert(!policy.includes(","), "Unexpected additional CSP policy");
	const directives = policy.split(";").map(s => s.trim());
	for (const rule of [
		"default-src 'none'",
		"frame-ancestors 'none'",
		"script-src-attr 'none'",
		"object-src 'none'",
		"form-action 'self'"
	]) {
		assert(directives.includes(rule), `Missing CSP rule ${rule}`);
	}
	const script = directives.find(s => s.startsWith("script-src "));
	assert(script, "Missing script-src");
	const sources = script.split(/\s+/).slice(1);
	const token =
		/^'(sha256-[A-Za-z0-9+/]{43}=|nonce-[A-Za-z0-9+/_-]{22,}={0,2})'$/;
	const approved = sources.filter(s => token.test(s));
	assert(approved.length, "Missing script hash or nonce");
	for (const source of sources) {
		assert(
			["'self'", "'strict-dynamic'", ...approved].includes(source),
			"Unexpected script source"
		);
	}
	// A restrictive policy with stale hashes can silently break hydration.
	for (const node of page.querySelectorAll("script:not([src])")) {
		if (node.getAttribute("type") === "application/ld+json") continue;
		const digest = cspHash(node.rawText);
		const nonce = node.getAttribute("nonce");
		assert(
			approved.includes(digest) || approved.includes(`'nonce-${nonce}'`),
			"CSP blocks an inline script"
		);
	}
	return approved.find(s => s.startsWith("'nonce-"));
}

async function checkPage(path, image) {
	const response = await get(path, "text/html");
	const page = parse(await response.text());
	const canonical = new URL(path, origin).href;
	const attr = (selector, name) =>
		page.querySelector(selector)?.getAttribute(name);
	const meta = key =>
		attr(`meta[property="${key}"],meta[name="${key}"]`, "content");
	const title = page.querySelector("title")?.text.trim();
	const et = path === "/et" || path.startsWith("/et/");
	const enPath = et ? path.slice(3) || "/" : path;
	assert.equal(
		attr("html", "lang"),
		et ? "et" : "en",
		path + " document language"
	);
	for (const [code, route] of [
		["en", enPath],
		["et", translated(enPath)],
		["x-default", enPath]
	]) {
		assert.equal(
			new URL(attr('link[hreflang="' + code + '"]', "href")).href,
			origin + route,
			code + " alternate on " + path
		);
	}
	assert.equal(meta("og:locale"), et ? "et_EE" : "en_US");
	assert.equal(
		attr(".language-switch a", "href"),
		et ? enPath : translated(path)
	);
	assert(title, "Missing title");
	assert(meta("description")?.trim(), "Missing description");
	assert.equal(page.querySelectorAll("h1").length, 1, "Expected one H1");
	assert.equal(
		new URL(attr('link[rel="canonical"]', "href")).href,
		canonical
	);
	assert.equal(new URL(meta("og:url")).href, canonical);
	for (const network of ["og", "twitter"]) {
		assert.equal(meta(network + ":title"), title);
		assert.equal(meta(network + ":image"), origin + image);
		assert(
			meta(network + ":image:alt")?.trim(),
			`Missing ${network} image alt text`
		);
	}
	assert.equal(meta("twitter:card"), "summary_large_image");
	assert.equal(meta("og:image:width"), "1200");
	assert.equal(meta("og:image:height"), "630");
	const png = await get(image, "image/png");
	const bytes = Buffer.from(await png.arrayBuffer());
	assert.equal(
		bytes.toString("hex", 0, 16),
		"89504e470d0a1a0a0000000d49484452",
		"Invalid PNG signature or IHDR"
	);
	assert.equal(bytes.readUInt32BE(16), 1200, "Incorrect image width");
	assert.equal(bytes.readUInt32BE(20), 630, "Incorrect image height");
	const nonce = checkPolicy(response, page);
	if (enPath === shelf) {
		assert.match(png.headers.get("cache-control") ?? "", /no-store/);
		assert(
			page.querySelector(
				`.pick-grid a[href^="${et ? "/et" : ""}/records/"]`
			)
		);
	}
	if (enPath === "/physical-media") {
		const repeat = await get(path, "text/html");
		const fresh = checkPolicy(repeat, parse(await repeat.text()));
		assert(
			nonce && fresh && fresh !== nonce,
			"Missing or reused CSP nonce"
		);
	}
}

const oldRecord =
	"/records/vinyl-lana-del-rey-did-you-know-that-theres-a-tunnel-under-ocean-blvd";
const record = "/records/lana-del-rey-ocean-blvd-vinyl-5553396";

async function checkEdition(prefix) {
	const response = await fetch(new URL(prefix + oldRecord, target), {
		redirect: "manual",
		signal: AbortSignal.timeout(15000)
	});
	assert.equal(response.status, 308);
	assert.equal(
		new URL(response.headers.get("location"), target).pathname,
		prefix + record
	);
	await checkPage(prefix + record, prefix + record + "/share.png");
}

async function checkDiscovery() {
	const retired = await fetch(
		new URL("/digital-art/tell-your-mother-you-love-her", target),
		{ redirect: "manual", signal: AbortSignal.timeout(15000) }
	);
	assert.equal(retired.status, 308);
	assert.equal(
		new URL(retired.headers.get("location"), target).pathname,
		"/digital-art"
	);
	const robots = await (await get("/robots.txt", "text/plain")).text();
	for (const path of [
		"/sitemap.xml",
		"/records/sitemap.xml",
		"/et/records/sitemap.xml"
	]) {
		assert(
			robots.includes("Sitemap: " + origin + path),
			"robots.txt missing " + path
		);
		const sitemap = await (await get(path, "application/xml")).text();
		assert(sitemap.includes("<urlset"), "Invalid " + path);
		if (path.endsWith("/records/sitemap.xml")) {
			const prefix = path.startsWith("/et/") ? "/et" : "";
			assert(
				!sitemap.includes(`<loc>${origin}${prefix}${oldRecord}</loc>`)
			);
			assert(sitemap.includes(`<loc>${origin}${prefix}${record}</loc>`));
			assert(sitemap.includes(`<loc>${origin}${prefix}${shelf}</loc>`));
		} else {
			for (const route of Object.keys(cards))
				assert(
					sitemap.includes(`<loc>${origin}${route}</loc>`),
					"Missing sitemap entry " + route
				);
		}
	}
}

const checks = Object.entries(cards).map(([path, image]) => [
	path,
	checkPage(path, image)
]);
for (const prefix of ["", "/et"]) {
	checks.push([
		prefix + shelf,
		checkPage(prefix + shelf, prefix + shelf + "/share.png")
	]);
	checks.push([prefix + record, checkEdition(prefix)]);
}
checks.push(["robots and sitemaps", checkDiscovery()]);
const results = await Promise.allSettled(checks.map(([, check]) => check));
for (const [i, result] of results.entries()) {
	if (result.status === "rejected") {
		console.error("FAIL", checks[i][0], result.reason.message);
		process.exitCode = 1;
	} else console.log("PASS", checks[i][0]);
}
