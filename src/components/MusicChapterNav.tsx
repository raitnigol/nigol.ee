"use client";
import { useLocale } from "./useLocale";
import { translator } from "../lib/i18n";

import { useEffect, useLayoutEffect, useState } from "react";

const chapters = [
	{ id: "pohhu-manifesto", label: "Manifesto", et: "Manifest" },
	{ id: "pohhu-physical-media", label: "Physical media", et: "Helikandjad" },
	{ id: "pohhu-merch", label: "Merch", et: "Fännikaup" },
	{ id: "pohhu-exhibitions-events", label: "Events", et: "Üritused" },
	{ id: "pohhu-lineup", label: "Lineup", et: "Koosseis" }
];

export default function MusicChapterNav() {
	const locale = useLocale();
	const t = translator(locale);
	const [current, setCurrent] = useState<string>();

	// The router keeps a small scroll offset if the top edge of the page
	// still fits inside the viewport. It can sit behind the sticky header.
	useLayoutEffect(() => {
		if (location.hash || window.scrollY <= 0) return;
		const header = document.querySelector<HTMLElement>(".site-header");
		if (header && window.scrollY <= header.offsetHeight)
			window.scrollTo({ top: 0, behavior: "instant" });
	}, []);

	useEffect(() => {
		const headings = chapters
			.map(chapter => document.getElementById(chapter.id))
			.filter((element): element is HTMLElement => element !== null);
		if (!headings.length) return;

		let frame = 0;
		function update() {
			frame = 0;
			const atEnd =
				window.scrollY > 0 &&
				window.scrollY + window.innerHeight >=
					document.documentElement.scrollHeight - 1;
			const anchorOffset =
				parseFloat(getComputedStyle(headings[0]).scrollMarginTop) || 0;
			const readingLine = Math.max(
				anchorOffset + 1,
				window.innerHeight * 0.25
			);
			let active = headings[0];
			for (const heading of headings) {
				if (!atEnd && heading.getBoundingClientRect().top > readingLine)
					break;
				active = heading;
			}
			setCurrent(active.id);
		}

		function scheduleUpdate() {
			if (!frame) frame = window.requestAnimationFrame(update);
		}

		scheduleUpdate();
		window.addEventListener("scroll", scheduleUpdate, { passive: true });
		window.addEventListener("resize", scheduleUpdate);
		window.addEventListener("pageshow", scheduleUpdate);
		window.addEventListener("hashchange", scheduleUpdate);
		const resize = new ResizeObserver(scheduleUpdate);
		const article = headings[0].closest("article");
		if (article) resize.observe(article);

		return () => {
			window.cancelAnimationFrame(frame);
			window.removeEventListener("scroll", scheduleUpdate);
			window.removeEventListener("resize", scheduleUpdate);
			window.removeEventListener("pageshow", scheduleUpdate);
			window.removeEventListener("hashchange", scheduleUpdate);
			resize.disconnect();
		};
	}, []);

	return (
		<nav
			id="pohhu-contents"
			className="collective-index"
			aria-label={t("Music contents", "Muusikalehe sisukord")}
		>
			<ul>
				{chapters.map(chapter => (
					<li key={chapter.id}>
						<a
							href={`#${chapter.id}`}
							aria-current={
								current === chapter.id ? "location" : undefined
							}
						>
							{t(chapter.label, chapter.et)}
						</a>
					</li>
				))}
			</ul>
		</nav>
	);
}
