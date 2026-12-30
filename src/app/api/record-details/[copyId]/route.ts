import { getPublishedCollection } from "../../../../lib/publishedCollection";
import { recordExtras } from "../../../../lib/recordExtras";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET(
	request: Request,
	{ params }: { params: Promise<{ copyId: string }> }
) {
	const { copyId } = await params;
	const locale =
		new URL(request.url).searchParams.get("lang") === "et" ? "et" : "en";
	try {
		const rows = await getPublishedCollection();
		const record = rows.find(row => row.copyId === copyId);
		if (!record) return new Response(null, { status: 404, headers });
		return Response.json(recordExtras(rows, record, locale, "copy"), {
			headers
		});
	} catch {
		return new Response(null, { status: 503, headers });
	}
}
