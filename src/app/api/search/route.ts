import { getPublishedCollection } from "../../../lib/publishedCollection";
import { publicShelves } from "../../../lib/handpicked";
import { collectionHits } from "../../../lib/siteSearch";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
	try {
		const records = await getPublishedCollection();
		const shelves = publicShelves(records).map(s => ({
			kind: "Page",
			name: s.name,
			href: s.path,
			tags: "handpicked shelves",
			detail: "Handpicked shelf · " + s.count
		}));
		return Response.json([...collectionHits(records), ...shelves], {
			headers
		});
	} catch {
		return Response.json(
			{ error: "collection_unavailable" },
			{ headers, status: 503 }
		);
	}
}
