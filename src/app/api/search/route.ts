import { getPublishedCollection } from "../../../lib/publishedCollection";
import { publicShelves } from "../../../lib/handpicked";
import { songIndex } from "../../../lib/songIndex";
import { collectionHits } from "../../../lib/siteSearch";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
	const locale =
		new URL(request.url).searchParams.get("lang") === "et" ? "et" : "en";
	try {
		const records = await getPublishedCollection();
		const shelves = publicShelves(records, locale).map(s => ({
			kind: "Page",
			name: s.name,
			href: s.path,
			tags: "handpicked shelves riiulid valik",
			detail:
				(locale === "et"
					? "Valik plaadiriiulilt · "
					: "Handpicked shelf · ") + s.count
		}));
		return Response.json(
			[
				...collectionHits(records, locale, songIndex(records)),
				...shelves
			],
			{
				headers
			}
		);
	} catch {
		return Response.json(
			{ error: "collection_unavailable" },
			{ headers, status: 503 }
		);
	}
}
