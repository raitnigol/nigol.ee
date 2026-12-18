"use client";
import { translator } from "../lib/i18n";
import { useLocale } from "./useLocale";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";

const SearchDialog = dynamic(() => import("./SearchDialog"), { ssr: false });

export function SiteSearch() {
	const t = translator(useLocale());
	const [open, setOpen] = useState(false);
	const key = useRef<HTMLElement>(null);
	useEffect(() => {
		if (key.current && /Mac|iPhone|iPad/.test(navigator.platform))
			key.current.textContent = "⌘ K";
		function toggle(event: KeyboardEvent) {
			const slash = event.key === "/" && !event.ctrlKey && !event.metaKey;
			const command =
				event.key.toLowerCase() === "k" &&
				(event.ctrlKey || event.metaKey);
			if (
				(!slash && !command) ||
				event.defaultPrevented ||
				event.altKey ||
				(command && event.shiftKey) ||
				event.isComposing
			)
				return;
			if (
				slash &&
				event.target instanceof HTMLElement &&
				(event.target.isContentEditable ||
					event.target.closest(
						"input, textarea, select, [role='textbox'], [role='slider'], audio, video, iframe"
					))
			)
				return;
			if (document.querySelector("dialog[open]:not(.site-finder)"))
				return;
			event.preventDefault();
			if (!event.repeat) setOpen(current => !current);
		}
		window.addEventListener("keydown", toggle);
		return () => window.removeEventListener("keydown", toggle);
	}, []);
	return (
		<>
			<button
				className="search-trigger"
				type="button"
				aria-haspopup="dialog"
				aria-keyshortcuts="Control+k Meta+k /"
				title={t("Search (/)", "Otsi (/)")}
				onClick={() => setOpen(true)}
			>
				<MagnifyingGlassIcon
					width={19}
					height={19}
					aria-hidden="true"
				/>
				<span>{t("Search", "Otsi")}</span>
				<kbd ref={key}>Ctrl K</kbd>
			</button>
			{open && <SearchDialog dismiss={() => setOpen(false)} />}
		</>
	);
}
