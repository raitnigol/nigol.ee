import type { MetadataRoute } from "next";
import { getPublishedCollection } from "../../lib/publishedCollection";
import { artistCounts, artistPath } from "../../lib/catalogue";
import { recordPath } from "../../lib/recordPath";
import { SITE_URL } from "../../lib/site";

// Mirror the public index, including its one canonical URL per release.
// Keep the static site map available even if the collection is offline.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	const records = await getPublishedCollection();
	const ids = new Set(records.map(record => record.id));
	const paths = [
		...Array.from(ids, recordPath),
		...artistCounts(records).map(r => artistPath(r.artist))
	];
	return paths.map(path => ({ url: new URL(path, SITE_URL).href }));
}
