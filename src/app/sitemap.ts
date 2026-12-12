import type { MetadataRoute } from "next";

import { SITE_URL } from "../lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
	const paths = [
		"/",
		"/music",
		"/physical-media",
		"/records",
		"/digital-art"
	];

	return paths.map(path => ({ url: new URL(path, SITE_URL).href }));
}
