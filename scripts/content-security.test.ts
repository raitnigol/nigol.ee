import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { contentSecurityPolicy, cspHash } from "../src/lib/contentSecurity.mjs";
import { proxy } from "../src/proxy";

test("the HTML policy only allows known scripts and style attributes", () => {
	const hash = cspHash("bootstrap()");
	const policy = contentSecurityPolicy({
		scripts: [hash],
		attributes: ["color:transparent"]
	}).split("; ");
	for (const directive of [
		"default-src 'none'",
		"base-uri 'self'",
		"object-src 'none'",
		"form-action 'self'",
		"frame-ancestors 'none'",
		"script-src 'self' " + hash,
		"script-src-attr 'none'",
		"style-src-attr 'unsafe-hashes' " + cspHash("color:transparent"),
		"frame-src 'self' https://open.spotify.com"
	])
		assert.ok(policy.includes(directive), directive);
	assert.doesNotMatch(policy.join("; "), /unsafe-inline|unsafe-eval/);
});

test("dynamic HTML gets a private response and a fresh nonce independent of incoming headers", t => {
	const previous = process.env.NODE_ENV;
	t.after(() => {
		if (previous === undefined) delete process.env.NODE_ENV;
		else process.env.NODE_ENV = previous;
	});
	process.env.NODE_ENV = "production";
	const request = new NextRequest("https://www.nigol.ee/physical-media", {
		headers: {
			"x-nonce": "client",
			"content-security-policy": "script-src 'none'"
		}
	});
	const values = Array.from({ length: 2 }, () => {
		const { headers } = proxy(request);
		const policy = headers.get("content-security-policy")!;
		assert.equal(headers.get("cache-control"), "private, no-store");
		const nonce = policy.match(
			/script-src 'self' 'nonce-([a-zA-Z0-9+/]{24})'/
		)?.[1];
		assert.ok(nonce);
		assert.equal(headers.get("x-middleware-request-x-nonce"), nonce);
		assert.equal(
			headers.get("x-middleware-request-content-security-policy"),
			policy
		);
		return nonce;
	});
	assert.notEqual(values[0], values[1]);
});
