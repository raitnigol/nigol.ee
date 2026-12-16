import { readdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { contentSecurityPolicy, cspHash } from "../src/lib/contentSecurity.mjs";

const { parse } = createRequire(import.meta.url)(
	"next/dist/compiled/node-html-parser"
);
const root = ".next";
const manifest = join(root, "routes-manifest.json");
const routes = JSON.parse(await readFile(manifest, "utf8"));

// Next emits its inline bootstrap and RSC payload only after headers() runs.
// Add hashes to the generated header rules, leaving the HTML and CDN caching intact.
// Fail the build if a framework update changes this output contract.
const pages = {
	"/(.*)": "_not-found",
	"/": "index",
	"/music": "music",
	"/music/kivi-baar": "music/kivi-baar",
	"/digital-art": "digital-art"
};
const app = join(root, "server/app");
for (const name of await readdir(app, { recursive: true })) {
	if (
		name.endsWith(".html") &&
		!Object.values(pages).includes(name.replaceAll("\\", "/").slice(0, -5))
	)
		throw new Error("Missing static CSP mapping for " + name);
}
for (const [path, file] of Object.entries(pages)) {
	const html = await readFile(join(app, file + ".html"), "utf8");
	const document = parse(html);
	for (const script of document.querySelectorAll("script[src]")) {
		if (!/^\/(?![\/\\])/.test(script.getAttribute("src")))
			throw new Error("Unexpected script origin on " + path);
	}
	const hashes = selector =>
		document.querySelectorAll(selector).map(node => cspHash(node.rawText));
	const scripts = hashes("script:not([src])");
	const rule = routes.headers
		.find(entry => entry.source === path)
		?.headers.find(header => header.key === "Content-Security-Policy");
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
	console.log("Prepared CSP for", path, scripts.length, "inline scripts");
}
await writeFile(manifest, JSON.stringify(routes, null, 2));
