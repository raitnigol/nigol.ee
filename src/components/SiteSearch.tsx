"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";

const SearchDialog = dynamic(() => import("./SearchDialog"), { ssr: false });

export function SiteSearch() {
	const [open, setOpen] = useState(false);
	const key = useRef<HTMLElement>(null);
	useEffect(() => {
		if (key.current && /Mac|iPhone|iPad/.test(navigator.platform))
			key.current.textContent = "⌘ K";
		function toggle(event: KeyboardEvent) {
			if (
				event.key.toLowerCase() !== "k" ||
				!(event.ctrlKey || event.metaKey) ||
				event.altKey ||
				event.shiftKey ||
				event.isComposing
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
				aria-label="Search site"
				aria-haspopup="dialog"
				aria-keyshortcuts="Control+k Meta+k"
				onClick={() => setOpen(true)}
			>
				<MagnifyingGlassIcon
					width={19}
					height={19}
					aria-hidden="true"
				/>
				<span>Search</span>
				<kbd ref={key}>Ctrl K</kbd>
			</button>
			{open && <SearchDialog dismiss={() => setOpen(false)} />}
		</>
	);
}
