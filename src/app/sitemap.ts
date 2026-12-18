import type { MetadataRoute } from "next";

import { physicalReleases, releasePath } from "../data/pohhu";
import { posts } from "../data/writing";
import { languageUrls } from "../lib/metadata";
import { locales } from "../lib/i18n";

export default function sitemap(): MetadataRoute.Sitemap {
	const paths = [
		"/",
		"/music",
		...physicalReleases.map(releasePath),
		"/music/kivi-baar",
		"/records/artists",
		"/physical-media",
		"/records",
		"/digital-art",
		"/blog",
		...posts.map(post => post.path),
		"/network",
		"/colophon"
	];

	return paths.flatMap(path => {
		const languages = languageUrls(path);
		return locales.map(locale => ({
			url: languages[locale],
			alternates: { languages }
		}));
	});
}
