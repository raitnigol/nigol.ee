import "server-only";
import sharp from "sharp";
import { getPublishedArtwork } from "./publishedCollection";

const maxBytes = 5 * 1024 * 1024;

// The Cover Art Archive delegates each front image to Internet Archive.
// Check each hop against the same release before sending a request.
async function archiveCover(source: string) {
	const id =
		/^https:\/\/coverartarchive\.org\/release\/([0-9a-f-]{36})\/front(?:-500)?$/.exec(
			source
		)?.[1];
	if (!id) return;
	const signal = AbortSignal.timeout(2400);
	let target = new URL(source);
	for (let i = 0; i < 4; i++) {
		const response = await fetch(target, {
			redirect: "manual",
			cache: "no-store",
			signal
		});
		if (response.status < 300 || response.status >= 400) return response;
		await response.body?.cancel();
		const location = response.headers.get("location");
		if (!location) return;
		target = new URL(location, target);
		if (
			target.protocol !== "https:" ||
			target.port ||
			target.username ||
			target.password ||
			!/^(?:(?:ia|dn)\d+\.[a-z]+\.)?archive\.org$/.test(
				target.hostname
			) ||
			!target.pathname.includes("/mbid-" + id + "/")
		)
			return;
	}
}

export async function readCover(source: string, allowArchive = false) {
	// Local special-edition artwork stays on the shelf. Use the disc design for unfurls.
	const upload = source.match(/^\/api\/collection-art\/([a-f0-9-]{36})$/);
	let response: Response;
	if (upload) response = await getPublishedArtwork(upload[1]);
	else if (
		allowArchive &&
		source.startsWith("https://coverartarchive.org/")
	) {
		const archive = await archiveCover(source);
		if (!archive) return;
		response = archive;
	} else {
		// Never follow a redirect, forward credentials, or fetch a visitor-supplied URL.
		if (
			!/^https:\/\/(?:i\.scdn\.co\/image\/[a-zA-Z0-9]+|i\.discogs\.com\/[a-zA-Z0-9_/.:=-]+)$/.test(
				source
			)
		)
			return;
		response = await fetch(source, {
			redirect: "error",
			cache: "no-store",
			signal: AbortSignal.timeout(2400)
		});
	}
	if (
		!response.ok ||
		!response.body ||
		!/^image\/(png|jpeg|webp)(;|$)/i.test(
			response.headers.get("content-type") ?? ""
		)
	)
		return;
	const reader = response.body.getReader();
	const chunks: Uint8Array[] = [];
	let bytes = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) return Buffer.concat(chunks);
		bytes += value.byteLength;
		if (bytes > maxBytes) {
			await reader.cancel();
			return;
		}
		chunks.push(value);
	}
}

export async function recordCover(source: string) {
	try {
		const data = await readCover(source);
		if (!data?.length) return;
		const jpeg = await sharp(data, { limitInputPixels: 16000000 })
			.rotate()
			.resize(440, 440)
			.jpeg({ quality: 90 })
			.toBuffer();
		return "data:image/jpeg;base64," + jpeg.toString("base64");
	} catch {
		// A missing, unsupported or slow cover still gets a format-specific card.
		return;
	}
}
