import type { MetadataRoute } from "next";
import { getPublishedCollection } from "../../lib/publishedCollection";
import { recordPath } from "../../lib/recordPath";
import { SITE_URL } from "../../lib/site";

// Mirror the public index, including its one canonical URL per release.
// Keep the static site map available even if the collection is offline.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	const records = await getPublishedCollection();
	const ids = new Set(records.map(record => record.id));
	return Array.from(ids, id => ({
		url: new URL(recordPath(id), SITE_URL).href
	}));
}
