import { clientErrorCodes } from "../../../lib/clientErrors";
import { SITE_URL } from "../../../lib/site";

// Reports are untrusted. Bound both memory and log volume by the fixed code
// set, even if a non-browser client spoofs every header. Each instance samples
// the first occurrence of each code per minute, without identifying visitors.
const last = new Map<string, number>();
const host = new URL(SITE_URL).host;

export function POST({ headers }: Request) {
	const code = headers.get("x-client-error");
	if (
		headers.get("host") !== host ||
		headers.get("origin") !== SITE_URL ||
		headers.get("sec-fetch-site") !== "same-origin" ||
		headers.has("transfer-encoding") ||
		Number(headers.get("content-length")) !== 0 ||
		!code ||
		!clientErrorCodes.has(code)
	)
		return new Response(null, { status: 400 });

	const now = Date.now();
	if (now - (last.get(code) ?? 0) >= 60_000) {
		last.set(code, now);
		console.warn("client-error", code);
	}
	return new Response(null, { status: 204 });
}
