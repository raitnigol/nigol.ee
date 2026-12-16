import { readCountHistory } from "../../../lib/publishedCollection";

export const dynamic = "force-dynamic";
export async function GET() {
	try {
		const points = await readCountHistory();
		return Response.json(
			{ points, asOf: Date.now() },
			{ headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } }
		);
	} catch {
		return Response.json(
			{ error: "history_unavailable" },
			{ status: 503, headers: { "Cache-Control": "no-store" } }
		);
	}
}
