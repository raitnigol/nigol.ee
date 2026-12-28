import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import sitemap from "../src/app/sitemap";
import { editions } from "../src/data/yearbooks";
import {
	certifiedArtistsFor,
	physicalReleases,
	physicalReleasesFor,
	releasePath
} from "../src/data/pohhu";
import { postFor, posts } from "../src/data/writing";
import { filterRecords, parseRecordQuery } from "../src/lib/catalogue";
import { basePath, localeFor, localPath, locales } from "../src/lib/i18n";
import { pageMetadata, recordMetadata } from "../src/lib/metadata";
import { parsePublishedRecords } from "../src/lib/publishedRecord";
import { SITE_URL } from "../src/lib/site";
import { collectionHits, searchHits } from "../src/lib/siteSearch";

test("language switches preserve deep links and never double-prefix a URL", () => {
	for (const en of [
		"/",
		"/#work",
		"/?q=album#terminal",
		"/physical-media?q=A%24AP+Rocky&sort=new&view=list#record=cd-1",
		"/records/artists/M%C3%A4ngupoiss%20K%C3%A4ru",
		"/digital-art#artwork/centre",
		"/etymology"
	]) {
		const et =
			"/et" +
			(en.startsWith("/?") || en.startsWith("/#") || en === "/"
				? en.slice(1)
				: en);
		assert.equal(localeFor(en), "en");
		assert.equal(localeFor(et), "et");
		assert.equal(basePath(et), en);
		for (const path of [en, et]) {
			assert.equal(localPath(path, "en"), en);
			assert.equal(localPath(path, "et"), et);
		}
	}
	assert.equal(localeFor(null), "en");
});

test("language selection leaves external URLs, fragments, APIs and assets alone", () => {
	for (const path of [
		"https://open.spotify.com/track/test",
		"//cdn.example.org/path",
		"/\\example.org/path",
		"mailto:me@example.org",
		"#collection",
		"?view=list",
		"/api/search",
		"/_next/image?url=cover",
		"/images/art.webp",
		"/records/a/share.png",
		"/et/collection.png",
		"/sitemap.xml"
	])
		for (const locale of locales)
			assert.equal(localPath(path, locale), path);
});

const pages = readdirSync("src/app", { recursive: true })
	.filter(file => file.endsWith("page.tsx") && !file.includes("[...missing]"))
	.map(file =>
		file
			.split(sep)
			.join("/")
			.replace(/(^|\/)page\.tsx$/, "")
	)
	.sort();

test("every page template, including dynamic segments, exists in both languages", () => {
	const english = pages.filter(
		page => page !== "et" && !page.startsWith("et/")
	);
	assert.ok(english.includes("") && english.includes("records/[id]"));
	assert.deepEqual(
		pages.filter(page => page === "et" || page.startsWith("et/")),
		english.map(page => (page ? "et/" + page : "et"))
	);
});

test("the sitemap and page metadata agree on every reciprocal language pair", () => {
	const items = sitemap();
	const mapped = new Map(items.map(item => [item.url, item]));
	assert.equal(mapped.size, items.length, "Duplicate sitemap URL");
	const paths = [
		...pages
			.filter(
				page =>
					!page.includes("[") &&
					!editions.some(
						e => e.status === "draft" && String(e.year) === page
					) &&
					page !== "et" &&
					!page.startsWith("et/")
			)
			.map(page => "/" + page),
		...physicalReleases.map(releasePath)
	];
	assert.equal(items.length, paths.length * 2);
	for (const path of paths) {
		const en = SITE_URL + path;
		const languages = {
			en,
			et: SITE_URL + "/et" + (path === "/" ? "" : path),
			"x-default": en
		};
		for (const locale of locales) {
			const url = languages[locale];
			assert.deepEqual(
				mapped.get(url)?.alternates?.languages,
				languages,
				url
			);
			const meta = pageMetadata("Title", "Description", path, locale);
			assert.deepEqual(meta.alternates, { canonical: url, languages });
			assert.equal(meta.openGraph?.url, url);
			assert.equal(
				meta.openGraph?.locale,
				locale === "et" ? "et_EE" : "en_US"
			);
		}
	}
});

const [album] = parsePublishedRecords(
	[
		{
			id: "artist-album",
			copyId: "one",
			artist: "Artist",
			title: "Album",
			format: "vinyl",
			year: "2024",
			description: "Signed by the artist.",
			image: "/cover.jpg"
		}
	],
	String
);

test("record cards localize the description and link back to the same edition", () => {
	const en = SITE_URL + "/records/artist-album";
	const et = SITE_URL + "/et/records/artist-album";
	const languages = { en, et, "x-default": en };
	for (const locale of locales) {
		const meta = recordMetadata(album, locale);
		const url = languages[locale];
		assert.deepEqual(meta.alternates, { canonical: url, languages });
		assert.equal(meta.openGraph?.url, url);
		assert.match(
			meta.description ?? "",
			locale === "et" ? /Vinüül.*plaadikogust/ : /Vinyl.*collection/
		);
		for (const images of [meta.openGraph?.images, meta.twitter?.images]) {
			assert.ok(Array.isArray(images));
			assert.equal(images[0].url, url + "/share.png");
		}
	}
});

test("Estonian and English filters select the same signed pressing in both searches", () => {
	const alternatives = [
		{ ...album, id: "unsigned", description: "Not signed." },
		{ ...album, id: "cd", format: "cd" as const },
		{ ...album, id: "older", year: "2023" },
		album
	];
	const hits = collectionHits(alternatives);
	for (const query of [
		"formaat:vinüül aasta:2024 autogrammiga",
		"format:vinyl year:2024 signed"
	]) {
		assert.deepEqual(parseRecordQuery(query), {
			format: "vinyl",
			year: "2024",
			signed: true,
			words: []
		});
		assert.deepEqual(filterRecords(alternatives, "all", query, "shelf"), [
			album
		]);
		assert.deepEqual(
			searchHits(query, hits).map(item => item.href),
			["/records/artist-album"]
		);
	}
});

test("artist, release and blog translations preserve credits and identifiers", () => {
	for (const [i, artist] of certifiedArtistsFor("en").entries()) {
		const et = certifiedArtistsFor("et")[i];
		assert.ok(et.bio.trim() && et.bio !== artist.bio);
		assert.deepEqual(et, { ...artist, bio: et.bio });
	}
	for (const [i, release] of physicalReleases.entries()) {
		const et = physicalReleasesFor("et")[i];
		assert.ok(et.pressRun.trim() && et.pressRun !== release.pressRun);
		assert.deepEqual(et, { ...release, pressRun: et.pressRun });
	}
	for (const post of posts) {
		const et = postFor(post, "et");
		assert.ok(et.title.trim() && et.title !== post.title);
		assert.ok(et.summary.trim() && et.summary !== post.summary);
		assert.deepEqual(et, { ...post, title: et.title, summary: et.summary });
	}
});

test("translation calls require both strings and reject empty placeholders", () => {
	const errors: string[] = [];
	for (const path of readdirSync("src", { recursive: true })) {
		if (!/\.tsx?$/.test(path)) continue;
		const source = readFileSync(join("src", path), "utf8");
		if (!source.includes("translator")) continue;
		const file = ts.createSourceFile(
			path,
			source,
			ts.ScriptTarget.Latest,
			true
		);
		const bindings = new Set<string>();
		const factory = (n: ts.Node) =>
			ts.isCallExpression(n) &&
			ts.isIdentifier(n.expression) &&
			n.expression.text === "translator";
		function visit(node: ts.Node) {
			if (
				ts.isVariableDeclaration(node) &&
				ts.isIdentifier(node.name) &&
				node.initializer &&
				factory(node.initializer)
			)
				bindings.add(node.name.text);
			if (
				ts.isCallExpression(node) &&
				(factory(node.expression) ||
					(ts.isIdentifier(node.expression) &&
						bindings.has(node.expression.text)))
			) {
				const args = node.arguments;
				if (
					args.length !== 2 ||
					args.some(a => ts.isStringLiteralLike(a) && !a.text.trim())
				) {
					const { line } = file.getLineAndCharacterOfPosition(
						node.getStart()
					);
					errors.push(path + ":" + (line + 1));
				}
			}
			ts.forEachChild(node, visit);
		}
		visit(file);
	}
	assert.deepEqual(errors, []);
});
