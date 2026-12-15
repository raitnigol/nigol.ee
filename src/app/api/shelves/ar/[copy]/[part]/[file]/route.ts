import sharp from "sharp";
import { headersFor } from "../../../../../../../lib/recordRoomPublic";
import {
	approvedPrint,
	readPackageSnapshot
} from "../../../../../../../lib/publicPackaging";
import { tabletopCopy } from "../../../../../../../lib/tabletopCopy";
import { buildTextures } from "../../../../../../../lib/tabletopPrint";
import { buildModel } from "../../../../../../../lib/tabletopModel";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Params = { params: Promise<{ copy: string; part: string; file: string }> };
const mime = {
	glb: "model/gltf-binary",
	usdz: "model/vnd.usdz+zip",
	jpg: "image/jpeg"
};

export async function GET(request: Request, { params }: Params) {
	const { copy, part, file } = await params;
	const headers = headersFor(request);
	headers.set("Content-Security-Policy", "default-src 'none'");
	headers.set("X-Robots-Tag", "noindex, noarchive");
	headers.set("CDN-Cache-Control", "no-store");
	const gone = () => new Response(null, { status: 404, headers });
	const token = process.env.RECORD_ROOM_READ_TOKEN;
	const asset = /^([a-f0-9]{64})\.(glb|usdz|jpg)$/.exec(file);
	if (
		process.env.PLINTH_SHELVES_ENABLED !== "1" ||
		process.env.PLINTH_PACKAGING_ENABLED !== "1" ||
		!token?.trim() ||
		!/^[a-zA-Z0-9_-]{1,256}$/.test(copy) ||
		!/^(package|[abcd])$/.test(part) ||
		(!asset && file !== "info.json") ||
		new URL(request.url).search
	)
		return gone();

	try {
		const current = async () =>
			tabletopCopy(await readPackageSnapshot(token), copy, part);
		const selection = await current();
		if (!selection) return gone();
		const { item, surfaces, spec, info } = selection;
		if (!asset) return Response.json(info, { headers });
		if (asset[1] !== info.revision) return gone();
		const format = asset[2] as keyof typeof mime;
		// Native viewers fetch directly, outside the browser session. Only
		// named, approved surfaces from this same copy can enter the file.
		const images = await Promise.all(
			surfaces.map(async s => {
				const blob = await approvedPrint(
					token,
					copy,
					s.role,
					s.assetId,
					s.revision
				);
				if (!blob) return null;
				const bytes = Buffer.from(await blob.arrayBuffer());
				if (
					blob.type === "image/png"
						? bytes.toString("hex", 0, 8) !== "89504e470d0a1a0a"
						: bytes.toString("ascii", 0, 4) !== "RIFF" ||
						  bytes.toString("ascii", 8, 12) !== "WEBP"
				)
					return null;
				const meta = await sharp(bytes, {
					limitInputPixels: 2048 * 2048
				}).metadata();
				if (
					meta.width !== s.width ||
					meta.height !== s.height ||
					(meta.pages ?? 1) !== 1 ||
					(meta.format !== "png" && meta.format !== "webp") ||
					"image/" + meta.format !== blob.type
				)
					return null;
				return [s.role, bytes] as const;
			})
		);
		if (images.some(image => !image)) return gone();
		const textures = await buildTextures(
			spec,
			item,
			Object.fromEntries(images.filter(image => image !== null))
		);
		const bytes =
			format === "jpg"
				? textures.front
				: buildModel(spec, textures, format);
		if (!bytes.length || bytes.length > 4_000_000)
			throw Error("Model size");
		// Membership, scans and even a physical finish can change during
		// conversion. Discard these bytes on any change or failed recheck.
		if ((await current())?.info.revision !== info.revision) return gone();
		return deliver(request, bytes, mime[format], headers);
	} catch {
		return new Response(null, { status: 503, headers });
	}
}

// Some native viewers probe a file before opening it. Every request goes
// through the same checks, including HEAD and requests for a single range.
function deliver(
	request: Request,
	bytes: Buffer,
	type: string,
	headers: Headers
) {
	headers.set("Content-Type", type);
	headers.set("Accept-Ranges", "bytes");
	const range = request.method === "GET" && request.headers.get("Range");
	const match = range && /^bytes=(\d*)-(\d*)$/.exec(range);
	let start = 0,
		end = bytes.length - 1;
	if (match) {
		start = match[1]
			? Number(match[1])
			: Math.max(0, bytes.length - Number(match[2]));
		if (match[1] && match[2]) end = Math.min(end, Number(match[2]));
		if (start > end) {
			headers.set("Content-Range", "bytes */" + bytes.length);
			return new Response(null, { status: 416, headers });
		}
		headers.set(
			"Content-Range",
			"bytes " + start + "-" + end + "/" + bytes.length
		);
	}
	headers.set("Content-Length", String(end - start + 1));
	const data =
		request.method === "HEAD"
			? null
			: new Uint8Array(bytes.subarray(start, end + 1));
	return new Response(data, { status: match ? 206 : 200, headers });
}
