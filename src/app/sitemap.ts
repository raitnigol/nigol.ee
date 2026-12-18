import type { MetadataRoute } from "next";

import { physicalReleases, releasePath } from "../data/pohhu";
import { posts } from "../data/writing";
import { SITE_URL } from "../lib/site";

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
		"/et",
		"/colophon"
	];

	return paths.map(path => ({ url: new URL(path, SITE_URL).href }));
}
