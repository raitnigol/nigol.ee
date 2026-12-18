import type { MetadataRoute } from "next";

import { physicalReleases, releasePath } from "../data/pohhu";
import { firstPost } from "../data/writing";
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
		firstPost.path,
		"/network",
		"/colophon"
	];

	return paths.map(path => ({ url: new URL(path, SITE_URL).href }));
}
