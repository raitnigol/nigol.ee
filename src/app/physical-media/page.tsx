import { HandpickedShelves } from "../../components/collection/HandpickedShelves";
import "../../styles/handpicked.css";
import { readFilters } from "../../lib/catalogue";
import { connection } from "next/server";
import { CollectionShowcase } from "../../components/collection/CollectionShowcase";
import { getPublishedCollection } from "../../lib/publishedCollection";
import { shelfPayload } from "../../lib/shelfRecord";
import { pageMetadata } from "../../lib/metadata";
import "../../styles/collection-modern.css";
import "../../styles/collection-insights.css";

export const metadata = pageMetadata(
	"Rait Nigol’s CD and Vinyl Collection · $.pohhu¥",
	"Browse Rait’s CD and vinyl collection by artist, release or pressing and listen on Spotify.",
	"/physical-media"
);

export default async function PhysicalMediaPage({
	searchParams
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	await connection();
	const records = await getPublishedCollection();
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(await searchParams)) {
		if (typeof value === "string") params.set(key, value);
	}
	return (
		<CollectionShowcase
			initial={readFilters(params)}
			catalogue={records.map(shelfPayload)}
			selections={<HandpickedShelves records={records} />}
		/>
	);
}
