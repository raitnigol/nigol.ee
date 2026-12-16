import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { contentSecurityPolicy, cspHash } from "../src/lib/contentSecurity.mjs";

const { parse } = createRequire(import.meta.url)(
	"next/dist/compiled/node-html-parser"
);
const root = ".next";
const manifest = join(root, "routes-manifest.json");
const routes = JSON.parse(await readFile(manifest, "utf8"));
const prerender = JSON.parse(
	await readFile(join(root, "prerender-manifest.json"), "utf8")
);
// The Vercel adapter has already exported both HTML and routing by this point.
const output = join(root, "output");
const config = join(output, "config.json");
const vercel = existsSync(config)
	? JSON.parse(await readFile(config, "utf8"))
	: null;
const header = "Content-Security-Policy";

// Next emits its inline bootstrap and RSC payload only after headers() runs.
// Add hashes to the generated header rules, leaving the HTML and CDN caching intact.
// Fail the build if a framework update changes this output contract.
const pages = Object.entries(prerender.routes)
	.filter(([, entry]) => entry.dataRoute?.endsWith(".rsc"))
	.map(([path]) => path);
if (!pages.includes("/") || !pages.includes("/_not-found"))
	throw new Error("Missing static home or error page");

for (const path of pages) {
	const file = path === "/" ? "index" : path.slice(1);
	const missing = path === "/_not-found";
	const source = missing ? "/(.*)" : path;
	const filename = !vercel
		? join(root, "server/app", file + ".html")
		: missing
		? join(output, "static/404.html")
		: join(output, "functions", file + ".prerender-fallback.html");
	const html = await readFile(filename, "utf8");
	const document = parse(html);
	for (const script of document.querySelectorAll("script[src]")) {
		if (!/^\/(?![\/\\])/.test(script.getAttribute("src")))
			throw new Error("Unexpected script origin on " + path);
	}
	const hashes = selector =>
		document.querySelectorAll(selector).map(node => cspHash(node.rawText));
	const scripts = hashes("script:not([src])");
	const route = routes.headers.find(entry => entry.source === source);
	const rule = route?.headers.find(item => item.key === header);
	if (
		!rule ||
		!scripts.length ||
		document.querySelectorAll("h1").length !== 1
	)
		throw new Error(
			"Missing static header rule, scripts or unique heading for " + path
		);
	const value = contentSecurityPolicy({
		scripts,
		styles: hashes("style"),
		attributes: document
			.querySelectorAll("[style]")
			.map(node => node.getAttribute("style"))
	});
	rule.value = value;
	if (vercel) {
		const pattern = new RegExp(route.regex).source;
		const matches = vercel.routes.filter(
			item =>
				item.headers?.[header] &&
				new RegExp(item.src).source === pattern
		);
		if (matches.length !== 1)
			throw new Error("Missing or ambiguous Vercel header for " + path);
		matches[0].headers[header] = value;
	}
	console.log("Prepared CSP for", path, scripts.length, "inline scripts");
}
await writeFile(manifest, JSON.stringify(routes, null, 2));
if (vercel) await writeFile(config, JSON.stringify(vercel, null, 2));
