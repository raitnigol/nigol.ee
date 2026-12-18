import { setTimeout as wait } from "node:timers/promises";
import { allowed, linkState, verdict } from "./health-checks.mjs";

// An image URL may return an HTML login or rate-limit page with status 200.
// Look at actual file bytes without downloading entire covers.
function validImage(type, data) {
	if (type === "image/png")
		return data.toString("hex", 0, 8) === "89504e470d0a1a0a";
	if (type === "image/jpeg") return data.toString("hex", 0, 3) === "ffd8ff";
	if (type === "image/webp") return data.toString("ascii", 8, 12) === "WEBP";
	if (type === "image/gif") return data.toString("ascii", 0, 3) === "GIF";
	if (type === "image/svg+xml") return /<svg[\s>]/i.test(data.toString());
	if (type === "image/avif")
		return data.toString("ascii", 4, 12) === "ftypavif";
	return false;
}

async function prefix(response) {
	const reader = response.body.getReader();
	let data = Buffer.alloc(0);
	try {
		while (data.length < 512) {
			const { done, value } = await reader.read();
			if (done) break;
			data = Buffer.concat([data, value]);
		}
		return data;
	} finally {
		await reader.cancel();
	}
}

async function request(start, kind, get) {
	let url = start;
	const signal = AbortSignal.timeout(10000);
	for (let i = 0; i < 5; i++) {
		if (!allowed(url, start))
			return {
				state: "unapproved",
				reason: "Check host or redirect " + url.hostname
			};
		const response = await get(url, {
			redirect: "manual",
			signal,
			credentials: "omit",
			headers: {
				"User-Agent":
					"nigol.ee link check (+https://www.nigol.ee/colophon)"
			}
		});
		const code = response.status;
		const type = response.headers.get("content-type")?.split(";")[0].trim();
		const result = { state: linkState(code), reason: "HTTP " + code };
		if (result.state === "ok" && kind !== "link" && response.body) {
			const bytes = await prefix(response);
			if (!validImage(type, bytes)) {
				if (type === "text/html")
					return {
						state: "review",
						reason: "HTML response for an image"
					};
				return {
					state: "invalid",
					reason: "Invalid image type or signature"
				};
			}
			if (
				kind === "wide" &&
				(type !== "image/png" ||
					bytes.length < 24 ||
					bytes.readUInt32BE(16) !== 1200 ||
					bytes.readUInt32BE(20) !== 630)
			)
				return {
					state: "invalid",
					reason: "Expected a 1200 × 630 PNG"
				};
			return result;
		}
		await response.body?.cancel();
		if (
			[301, 302, 303, 307, 308].includes(code) &&
			response.headers.has("location")
		) {
			url = new URL(response.headers.get("location"), url);
			continue;
		}
		if (result.state === "ok" && kind !== "link")
			return { state: "invalid", reason: "Empty artwork" };
		return result;
	}
	return { state: "review", reason: "Too many redirects" };
}

export async function inspect(url, kind, get = fetch, pause = wait) {
	async function attempt() {
		try {
			return await request(url, kind, get);
		} catch (e) {
			return {
				state: "unavailable",
				reason: e.name === "TimeoutError" ? "Timeout" : "Request failed"
			};
		}
	}
	const first = await attempt();
	if (["ok", "unapproved", "restricted", "review"].includes(first.state))
		return { type: verdict(first.state), reason: first.reason };
	await pause(900);
	const second = await attempt();
	return {
		type: verdict(first.state, second.state),
		reason: first.reason + " then " + second.reason
	};
}
