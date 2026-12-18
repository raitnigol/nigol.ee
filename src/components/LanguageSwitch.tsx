"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { locales, localPath, localeFor } from "../lib/i18n";

const names = { en: "English", et: "Eesti keeles" };

// A normal anchor works before hydration and changes the document language
// even without JavaScript. Keep the current query and fragment on client visits.
// Filters may replace history without a route change, so refresh at activation too.
export function LanguageSwitch() {
	const path = usePathname() ?? "/";
	const current = localeFor(path);
	const link = useRef<HTMLAnchorElement>(null);
	useEffect(() => {
		const refresh = () => {
			if (link.current) syncLink(link.current);
		};
		refresh();
		window.addEventListener("popstate", refresh);
		window.addEventListener("hashchange", refresh);
		return () => {
			window.removeEventListener("popstate", refresh);
			window.removeEventListener("hashchange", refresh);
		};
	}, [path]);

	return (
		<div
			className="language-switch"
			role="group"
			aria-label={current === "et" ? "Keel" : "Language"}
		>
			{locales.map(lang =>
				lang === current ? (
					<span key={lang} aria-current="true" lang={lang}>
						{lang.toUpperCase()}
					</span>
				) : (
					<a
						ref={link}
						key={lang}
						lang={lang}
						hrefLang={lang}
						className="focus-ring"
						href={localPath(path, lang)}
						title={names[lang]}
						aria-label={lang.toUpperCase() + " · " + names[lang]}
						onFocus={e => syncLink(e.currentTarget)}
						onPointerEnter={e => syncLink(e.currentTarget)}
						onContextMenu={e => syncLink(e.currentTarget)}
						onClick={e => syncLink(e.currentTarget)}
					>
						{lang.toUpperCase()}
					</a>
				)
			)}
		</div>
	);
}

function syncLink(link: HTMLAnchorElement) {
	const url = new URL(location.href);
	url.pathname = localPath(
		url.pathname,
		link.hreflang === "et" ? "et" : "en"
	);
	// Carry the first visible shelf item across widths. The destination
	// consumes this hint once so a regular refresh still resets pagination.
	const start = document.getElementById("shelf-records")?.dataset.start;
	if (start && start !== "0") {
		url.searchParams.set("shelfStart", start);
		if (!url.hash) url.hash = "collection";
	}
	link.href = url.href;
}
