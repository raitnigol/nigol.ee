import { createHash } from "node:crypto";

export function cspHash(text) {
	return (
		"'sha256-" + createHash("sha256").update(text).digest("base64") + "'"
	);
}

// Navigation can switch between sections without replacing the document.
// Keep this resource list valid across the entire app, including Plinth's srcdoc.
/** @param {{nonce?: string, scripts?: string[], styles?: string[], attributes?: string[]}} options */
export function contentSecurityPolicy({
	nonce = "",
	scripts = [],
	styles = [],
	attributes = []
} = {}) {
	const token = nonce ? ["'nonce-" + nonce + "'"] : [];
	const allowed = values => [...new Set(values)].join(" ");
	return [
		"default-src 'none'",
		"base-uri 'self'",
		"object-src 'none'",
		"frame-ancestors 'none'",
		"form-action 'self'",
		"script-src " + allowed(["'self'", ...token, ...scripts]),
		"script-src-attr 'none'",
		// The collection inserts an empty stylesheet on client navigation.
		"style-src " + allowed(["'self'", cspHash(""), ...token, ...styles]),
		// Exact server-rendered style values (e.g. Next Image), never event handlers.
		"style-src-attr " +
			allowed(["'unsafe-hashes'", ...attributes.map(cspHash)]),
		"font-src 'self'",
		// Published cover art can come from independent HTTPS archives and CDNs.
		"img-src 'self' https: data: blob:",
		"connect-src 'self' blob:",
		"worker-src 'self'",
		"frame-src 'self' https://open.spotify.com",
		"manifest-src 'self'",
		"upgrade-insecure-requests"
	].join("; ");
}
