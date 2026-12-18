export const locales = ["en", "et"] as const;
export type Locale = (typeof locales)[number];

export function translator(locale: Locale) {
	return <E extends string, T extends string>(
		english: E,
		estonian: T
	): E | T => (locale === "et" ? estonian : english);
}

const estonian = /^\/et(?=[/?#]|$)/;
export function localeFor(path: string | null): Locale {
	return path && estonian.test(path) ? "et" : "en";
}

// Only local page links change language. Never rewrite a protocol-relative
// link, fragment, asset, or a request to the shared API.
function isPage(path: string) {
	return (
		/^\/(?![\\/])/.test(path) &&
		!/^\/(?:api|_next|plinth|images|collection-design)(?:[/?#]|$)/.test(
			path
		) &&
		!/\.(?:png|jpe?g|gif|webp|svg|ico|pdf|xml|txt|js|css)(?:[?#]|$)/i.test(
			path
		)
	);
}
export function basePath(path: string) {
	if (!estonian.test(path)) return path;
	const suffix = path.slice(3);
	return "/" + suffix.replace(/^[/\\]+/, "");
}

export function localPath(path: string, locale: Locale): string {
	if (!isPage(path)) return path;
	const base = basePath(path);
	if (locale === "en") return base;
	return "/et" + (/^\/(?:[?#]|$)/.test(base) ? base.slice(1) : base);
}
