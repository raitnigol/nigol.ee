import type { MetadataRoute } from "next";
import { getPublishedCollection } from "../../lib/publishedCollection";
import { publicShelves } from "../../lib/handpicked";
import { artistCounts, artistPath } from "../../lib/catalogue";
import { recordPath } from "../../lib/recordPath";
import { languageUrls } from "../../lib/metadata";
import type { Locale } from "../../lib/i18n";

// Mirror the public index, including its one canonical URL per release.
// Keep the static site map available even if the collection is offline.

export async function recordsSitemap(
	locale: Locale
): Promise<MetadataRoute.Sitemap> {
	const records = await getPublishedCollection();
	const recordPaths = new Set(records.map(recordPath));
	const paths = [
		...recordPaths,
		...publicShelves(records).map(s => s.path),
		...artistCounts(records).map(r => artistPath(r.artist))
	];
	return paths.map(path => {
		const languages = languageUrls(path);
		return { url: languages[locale], alternates: { languages } };
	});
}
