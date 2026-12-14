import {
	headersFor,
	recordRoom,
	requestOptions
} from "../../../../lib/recordRoomPublic";

export const dynamic = "force-dynamic";
const id = /^[a-zA-Z0-9_-]{1,256}$/;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const position = /^(?:[1-9]|[1-5][0-9]|6[0-4])$/;

function dimension(n: unknown) {
	return typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 2048;
}

// Each call is authorised against the current published copy in Record Room.
// No index of projects, image sources or unpublished pages is exposed here.
export async function GET(request: Request) {
	const headers = headersFor(request);
	headers.set("Content-Security-Policy", "default-src 'none'");
	const gone = () => new Response(null, { status: 404, headers });
	const token = process.env.RECORD_ROOM_READ_TOKEN;
	if (process.env.PLINTH_SHELVES_ENABLED !== "1" ||
		process.env.PLINTH_PACKAGING_ENABLED !== "1" || !token?.trim()) return gone();
	const params = new URL(request.url).searchParams;
	const copy = params.get("copy");
	if (!copy || !id.test(copy)) return gone();
	const url = recordRoom + "/api/packaging/v1/" + copy + "/booklet";
	try {
		if (params.size === 1) {
			const res = await fetch(url, requestOptions(token, "application/json"));
			if (res.status !== 200 || res.redirected ||
				res.headers.get("Content-Type")?.split(";")[0] !== "application/json") return gone();
			const data = await res.json();
			if (data?.schemaVersion !== 1 || data.copyId !== copy ||
				typeof data.revision !== "string" || !uuid.test(data.revision) ||
				!Array.isArray(data.pages) || !data.pages.length || data.pages.length > 64) return gone();
			const pages = [];
			for (const page of data.pages) {
				if (!dimension(page?.width) || !dimension(page?.height)) return gone();
				pages.push({ width: page.width, height: page.height });
			}
			return Response.json({ schemaVersion: 1, copyId: copy, revision: data.revision, pages }, { headers });
		}
		const revision = params.get("revision");
		const page = params.get("page");
		if (params.size !== 3 || !revision || !uuid.test(revision) || !page || !position.test(page)) return gone();
		const res = await fetch(url + "/" + revision + "/" + page, requestOptions(token, "image/webp,image/png"));
		const type = res.headers.get("Content-Type");
		if (res.status !== 200 || res.redirected || (type !== "image/png" && type !== "image/webp") ||
			Number(res.headers.get("Content-Length")) > 4_000_000) return gone();
		const blob = await res.blob();
		if (!blob.size || blob.size > 4_000_000) return gone();
		headers.set("Content-Type", type);
		return new Response(blob, { headers });
	} catch {
		return new Response(null, { status: 503, headers });
	}
}
