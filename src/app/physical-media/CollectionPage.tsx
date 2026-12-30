import { HandpickedShelves } from "../../components/collection/HandpickedShelves";
import "../../styles/handpicked.css";
import { coverRanksFor } from "../../lib/coverIndex";
import "../../styles/cover-wall.css";
import { readFilters } from "../../lib/catalogue";
import { connection } from "next/server";
import { CollectionShowcase } from "../../components/collection/CollectionShowcase";
import { getPublishedCollection } from "../../lib/publishedCollection";
import { songIndex } from "../../lib/songIndex";
import { packShelf } from "../../lib/shelfRecord";
import { pageMetadata } from "../../lib/metadata";
import "../../styles/collection-modern.css";
import "../../styles/collection-insights.css";
import "../../styles/recent-records.css";

import { type Locale, translator } from "../../lib/i18n";

export function collectionMetadata(locale: Locale) {
	const t = translator(locale);
	return pageMetadata(
		t(
			"Rait Nigol’s CD and Vinyl Collection · $.pohhu¥",
			"Rait Nigoli CD- ja vinüülplaadikogu · $.pohhu¥"
		),
		t(
			"Browse Rait’s CD and vinyl collection by artist, release or pressing and listen on Spotify.",
			"Sirvi Rait Nigoli CD-sid ja vinüülplaate artisti, väljaande või pressi järgi ning kuula muusikat Spotifys."
		),
		"/physical-media",
		locale
	);
}

export type CollectionProps = {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function CollectionPage({
	searchParams,
	locale
}: CollectionProps & { locale: Locale }) {
	await connection();
	const records = await getPublishedCollection();
	const ranks = await coverRanksFor(records);
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(await searchParams)) {
		if (typeof value === "string") params.set(key, value);
	}
	const start = Number(params.get("shelfStart"));
	return (
		<CollectionShowcase
			songs={songIndex(records)}
			initialStart={
				Number.isSafeInteger(start) &&
				start > 0 &&
				start < records.length
					? start
					: 0
			}
			initial={readFilters(params)}
			catalogue={packShelf(records, ranks)}
			selections={<HandpickedShelves records={records} locale={locale} />}
		/>
	);
}
