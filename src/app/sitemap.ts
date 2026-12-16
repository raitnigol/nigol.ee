import type { MetadataRoute } from "next";

import { physicalReleases, releasePath } from "../data/pohhu";
import { poem, firstPost } from "../data/writing";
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
		poem.path,
		"/blog",
		firstPost.path,
		"/colophon"
	];

	return paths.map(path => ({ url: new URL(path, SITE_URL).href }));
}
