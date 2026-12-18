import { basePath } from "./i18n";
import { SITE_URL } from "./site";

const sections = ["music", "physical-media", "records", "digital-art"];
export const clientErrorCodes = new Set(
	["home", ...sections].flatMap(page => [
		page + ".error",
		page + ".rejection"
	])
);

export function watchClientErrors(browser: Window) {
	const { location } = browser;
	if (location.origin !== SITE_URL) return;
	const sent = new Set<string>();
	const bundle = SITE_URL + "/_next/static/";

	// Only send a fixed code, once per document. Never serialize the exception.
	async function report(kind: "error" | "rejection") {
		const path = basePath(location.pathname);
		const page =
			path === "/"
				? "home"
				: sections.find(
						section =>
							path === "/" + section ||
							path.startsWith("/" + section + "/")
				  );
		if (!page) return;
		const code = page + "." + kind;
		if (sent.has(code)) return;
		sent.add(code);
		try {
			await browser.fetch("/api/client-error", {
				method: "POST",
				mode: "same-origin",
				credentials: "omit",
				referrer: "",
				redirect: "error",
				headers: { "X-Client-Error": code },
				keepalive: true
			});
		} catch {
			// A failed report must never trigger another unhandled rejection.
		}
	}

	browser.addEventListener("error", event => {
		if (event.isTrusted && event.filename?.startsWith(bundle))
			void report("error");
	});
	browser.addEventListener("unhandledrejection", event => {
		if (!event.isTrusted || !(event.reason instanceof Error)) return;
		// Check the source locally. Ignore third-party scripts and extensions.
		const stack = event.reason.stack;
		if (
			typeof stack === "string" &&
			stack.includes(bundle) &&
			!stack.includes("-extension://")
		)
			void report("rejection");
	});
}
