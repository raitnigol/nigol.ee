const recordSlugs = require("./src/data/recordSlugs.json");
const basePolicy = "base-uri 'self'; frame-ancestors 'none'; object-src 'none'; form-action 'self'";
const securityHeaders = [
	{ key: "Content-Security-Policy", value: basePolicy },
	{
		key: "Permissions-Policy",
		value: "camera=(), geolocation=(), microphone=()"
	},
	{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
	{ key: "X-Content-Type-Options", value: "nosniff" },
	{ key: "X-Frame-Options", value: "DENY" }
];

const recordFonts = [
	"./node_modules/@fontsource/outfit/files/outfit-latin-500-normal.woff",
	"./node_modules/@fontsource/outfit/files/outfit-latin-800-normal.woff"
];
const yearbookAssets = [...recordFonts, "./src/assets/art/pink-blossoms-butterflies.webp"];
const staticPages = require("./src/data/staticPages.json");

/** @type {import("next").NextConfig} */
const config = {
	env: {
		NEXT_PUBLIC_PLINTH_SHELVES: process.env.PLINTH_SHELVES_ENABLED === "1" ? "1" : "0",
		NEXT_PUBLIC_COMMIT_SHA: process.env.VERCEL_GIT_COMMIT_SHA ?? ""
	},
	poweredByHeader: false,
	// Match retired paths before removing a trailing slash (see redirects).
	skipTrailingSlashRedirect: true,
	outputFileTracingIncludes: {
		"/2026/share.png": yearbookAssets,
		"/et/2026/share.png": yearbookAssets,
		"/records/**/share.png": recordFonts,
		"/et/records/**/share.png": recordFonts,
		"/api/shelves/ar/**": ["./node_modules/@fontsource/inter/files/inter-*-600-normal.woff"]
	},
	reactStrictMode: true,
	images: {
		localPatterns: [
			"/images/**",
			"/collection-design/**",
			"/_next/static/media/**"
		].map(pathname => ({ pathname, search: "" })),
		remotePatterns: ["i.scdn.co", "i.discogs.com"].map(hostname => ({
			protocol: "https",
			hostname,
			port: "",
			pathname: "/**"
		})),
		formats: ["image/webp"],
		qualities: [75, 90],
		deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
		imageSizes: [32, 48, 64, 96, 128, 160, 256, 384, 480]
	},
	async rewrites() {
		return [
			{ source: "/plinth/ar/copy", destination: "/plinth/ar/copy.html" },
			{ source: "/plinth/ar/victrola", destination: "/plinth/ar/victrola.html" }
		];
	},
	async headers() {
		return [
			{
				source: "/(.*)",
				headers: securityHeaders
			},
			// scripts/static-csp.mjs adds per-document hashes after Next renders these pages.
			...staticPages.flatMap(path => [path, path === "/" ? "/et" : "/et" + path]).map(source => ({
				source,
				headers: [{ key: "Content-Security-Policy", value: basePolicy }]
			})),
			// Only the standalone AR viewer needs WebAssembly to decode its models.
			{
				source: "/plinth/ar/:path*",
				headers: [{
					key: "Content-Security-Policy",
					value: basePolicy + "; default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self' blob:; worker-src 'self'; font-src 'self'"
				}]
			},
			// Native AR viewers fetch each static model without the page session.
			...[
				["victrola.usdz", "model/vnd.usdz+zip"],
				["victrola.glb", "model/gltf-binary"]
			].map(([file, value]) => ({
				source: "/plinth/ar/" + file,
				headers: [{ key: "Content-Type", value }]
			})),
			// These public URLs can be replaced in place. Fingerprinted build
			// assets already receive a year-long immutable policy from Next.
			...[
				"/images/:path*",
				"/collection-design/:path*",
				"/favicon.ico",
				"/og.png"
			].map(source => ({
				source,
				headers: [
					{
						key: "Cache-Control",
						value: "public, max-age=3600, must-revalidate"
					}
				]
			})),
			{
				// The preparation script puts a content hash in every filename here.
				source: "/images/pohhu/opening/:path*",
				headers: [
					{
						key: "Cache-Control",
						value: "public, max-age=31536000, immutable"
					}
				]
			}
		];
	},
	async redirects() {
		const big = "artists/" + encodeURIComponent("The Notorious B.I.G");
		const records = [
			...Object.entries(recordSlugs),
			["artists/N.W.A", "artists/N.W.A."],
			[big, big + "."]
		];
		// The offline snapshot still publishes the original artist credit and
		// separate CDs. Only Record Room has the corrected credit and two-CD set.
		if (process.env.RECORD_ROOM_READ_TOKEN) {
			const credit = "artists/" + encodeURIComponent("Fugees, Ms. Lauryn Hill, Wyclef Jean");
			records.push(
				[credit, "artists/Fugees"],
				[credit.replaceAll("%2C", ","), "artists/Fugees"],
				["cd-straight-outta-compton", "cd-efil4zaggin"]
			);
		}
		const aliases = [
			...["", "/et"].flatMap(prefix => records.map(([from, to]) => ({
				source: prefix + "/records/" + from,
				destination: prefix + "/records/" + to,
				permanent: true
			}))),
			{
				source: "/digital-art/tell-your-mother-you-love-her",
				destination: "/digital-art",
				permanent: true
			},
			...["/home", "/index.html", "/projects", "/skills"].map(source => ({
				source,
				destination: "/",
				permanent: true
			}))
		];
		const www = "https://www.nigol.ee";
		const apex = [{ type: "host", value: "nigol\\.ee" }];
		return [
			// When the apex is connected to this deployment, change host and path
			// together. Keep redirects on previews and local builds relative.
			...aliases.map(rule => ({
				...rule,
				has: apex,
				destination: www + rule.destination
			})),
			{ source: "/:path*", has: apex, destination: www + "/:path*", permanent: true },
			...aliases,
			// Next accepts either slash form for custom redirects. Only paths
			// that didn't match an alias still need the default slash cleanup.
			{ source: "/:path+/", destination: "/:path+", permanent: true }
		];
	}
};

module.exports = config;
