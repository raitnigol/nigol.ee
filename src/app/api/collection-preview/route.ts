import { collectionPreview } from "../../../lib/collectionPreview";
import { getPublishedCollection } from "../../../lib/publishedCollection";

export const dynamic = "force-dynamic";

// The catalogue already has a short publication cache. Never retain a
// separate homepage snapshot that can outlive a withdrawal.
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
	try {
		return Response.json(
			collectionPreview(await getPublishedCollection()),
			{ headers }
		);
	} catch {
		return Response.json(
			{ error: "collection_unavailable" },
			{ status: 503, headers }
		);
	}
}
