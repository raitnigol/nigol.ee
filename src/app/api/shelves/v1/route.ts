import { projectShelves } from "../../../../lib/projectShelves";
import { headersFor, readPublishedRows } from "../../../../lib/recordRoomPublic";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
	const headers = headersFor(request);
	if (process.env.PLINTH_SHELVES_ENABLED !== "1")
		return new Response(null, { status: 404, headers });
	try {
		// Always perform a fresh publication check. The normal gallery can use
		// a build snapshot or a cached result. Neither belongs on this route.
		const rows = await readPublishedRows(
			process.env.RECORD_ROOM_READ_TOKEN
		);
		return Response.json(projectShelves(rows), { headers });
	} catch {
		return Response.json(
			{ error: "shelves_unavailable" },
			{ status: 503, headers }
		);
	}
}
