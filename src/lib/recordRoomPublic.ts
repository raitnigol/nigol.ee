// Shared public shelf source. Credentials come from server
// callers only. No upstream path, token or headers come from the visitor.
export const recordRoom = "https://pohhuy-record-room.nixol.chatgpt.site";

export function requestOptions(token: string, accept: string): RequestInit {
	return {
		method: "GET",
		headers: {
			Accept: accept,
			"OAI-Sites-Authorization": "Bearer " + token
		},
		cache: "no-store",
		redirect: "error",
		signal: AbortSignal.timeout(15_000)
	};
}

export async function readPublishedRows(
	token: string | undefined
): Promise<unknown> {
	if (!token?.trim()) throw new Error("Record Room access is unavailable");
	const response = await fetch(
		recordRoom + "/api/collection",
		requestOptions(token, "application/json")
	);
	if (
		response.status !== 200 ||
		response.headers.get("content-type")?.split(";")[0].trim() !==
			"application/json"
	) {
		throw new Error("Record Room collection is unavailable");
	}
	return response.json();
}

export function headersFor(request: Request) {
	const headers = new Headers({
		"Cache-Control": "private, no-store",
		"X-Content-Type-Options": "nosniff",
		Vary: "Origin"
	});
	const origin = process.env.PLINTH_ORIGIN;
	if (origin && request.headers.get("Origin") === origin) {
		try {
			const url = new URL(origin);
			if (url.protocol === "https:" && url.origin === origin)
				headers.set("Access-Control-Allow-Origin", origin);
		} catch {
			// A misconfigured origin disables cross-origin access only.
		}
	}
	return headers;
}
