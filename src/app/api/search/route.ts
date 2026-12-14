import { getPublishedCollection } from "../../../lib/publishedCollection";
import { collectionHits } from "../../../lib/siteSearch";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
	try {
		return Response.json(collectionHits(await getPublishedCollection()), {
			headers
		});
	} catch {
		return Response.json(
			{ error: "collection_unavailable" },
			{ headers, status: 503 }
		);
	}
}
