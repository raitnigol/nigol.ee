import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../src/app/api/client-error/route";
import { watchClientErrors } from "../src/lib/clientErrors";
import { SITE_URL } from "../src/lib/site";

test("browser reports only coarse first-party failures once per document", t => {
	const listeners = new Map<string, (event: object) => void>();
	const location = new URL("/records/secret?query=private", SITE_URL);
	const fetch = t.mock.fn(async () => {
		throw new Error("offline");
	});
	watchClientErrors({
		location,
		fetch,
		addEventListener: listeners.set.bind(listeners)
	} as unknown as Window);

	const error = listeners.get("error")!;
	const rejection = listeners.get("unhandledrejection")!;
	const filename = SITE_URL + "/_next/static/chunks/app.js";
	const reason = new Error("sensitive details");
	reason.stack = "Error: sensitive details\n    at " + filename + ":1:1";
	error({ isTrusted: true, filename: "moz-extension://addon.js" });
	error({ isTrusted: false, filename });
	rejection({ isTrusted: true, reason: "secret" });
	rejection({ isTrusted: true, reason: new Error("other source") });
	assert.equal(fetch.mock.callCount(), 0);

	for (let i = 0; i < 10; i++) {
		error({ isTrusted: true, filename, message: "private" });
		rejection({ isTrusted: true, reason });
	}
	location.pathname = "/et/records/secret";
	error({ isTrusted: true, filename });
	location.pathname = "/et/music/releases/secret";
	error({ isTrusted: true, filename });
	assert.deepEqual(
		fetch.mock.calls.map(call => call.arguments),
		["records.error", "records.rejection", "music.error"].map(code => [
			"/api/client-error",
			{
				method: "POST",
				mode: "same-origin",
				credentials: "omit",
				referrer: "",
				redirect: "error",
				headers: { "X-Client-Error": code },
				keepalive: true
			}
		])
	);
});

test("the public endpoint rejects arbitrary data and samples fixed codes per instance", t => {
	const log = t.mock.method(console, "warn", () => {});
	const now = t.mock.method(Date, "now", () => 100_000);
	const report = (override: Record<string, string> = {}) =>
		POST(
			new Request(SITE_URL + "/api/client-error", {
				method: "POST",
				headers: {
					host: "www.nigol.ee",
					origin: SITE_URL,
					"sec-fetch-site": "same-origin",
					"x-client-error": "music.error",
					...override
				}
			})
		).status;

	assert.equal(report({ host: "other.example" }), 400);
	assert.equal(report({ origin: "null" }), 400);
	assert.equal(report({ "sec-fetch-site": "cross-site" }), 400);
	assert.equal(report({ "content-length": "1234" }), 400);
	assert.equal(report({ "transfer-encoding": "chunked" }), 400);
	assert.equal(report({ "x-client-error": "music.error secret" }), 400);
	assert.equal(log.mock.callCount(), 0);
	for (let i = 0; i < 50; i++) assert.equal(report(), 204);
	assert.deepEqual(
		log.mock.calls.map(call => call.arguments),
		[["client-error", "music.error"]]
	);
	now.mock.mockImplementation(() => 160_000);
	assert.equal(report(), 204);
	assert.equal(log.mock.callCount(), 2);
});
