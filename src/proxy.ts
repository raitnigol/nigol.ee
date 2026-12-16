import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy } from "./lib/contentSecurity.mjs";

// Only these routes render on request. The static pages get hashes at build time.
export const config = {
	matcher: ["/physical-media", "/records/:path*", "/music/releases/:slug"]
};

export function proxy(request: NextRequest) {
	if (process.env.NODE_ENV !== "production") return NextResponse.next();
	const nonce = randomBytes(18).toString("base64");
	const policy = contentSecurityPolicy({
		nonce,
		attributes: ["color:transparent", "scroll-margin-top:inherit"]
	});
	const headers = new Headers(request.headers);
	headers.set("Content-Security-Policy", policy);
	headers.set("x-nonce", nonce);
	const response = NextResponse.next({ request: { headers } });
	response.headers.set("Content-Security-Policy", policy);
	response.headers.set("Cache-Control", "private, no-store");
	return response;
}
