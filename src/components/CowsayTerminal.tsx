"use client";

import { useEffect, useRef, useState } from "react";
import { COPYPASTA_LAST_ID_KEY, pickCopypasta } from "../lib/copypasta";
import { cowsay, getCowsayMaxWidth } from "../lib/cowsay";
import { type Locale, translator } from "../lib/i18n";
import { TerminalCommand } from "./TerminalWindow";

export function CowsayTerminal({
	initial,
	locale
}: {
	initial: string[];
	locale: Locale;
}) {
	const t = translator(locale);
	const artRef = useRef<HTMLPreElement>(null);
	const lastId = useRef<string | null>(null);
	const [paragraphs, setParagraphs] = useState(initial);
	const [roll, setRoll] = useState(0);
	const [error, setError] = useState(false);
	const [width, setWidth] = useState(32);
	const message = paragraphs.join("\n\n");

	useEffect(() => {
		const pre = artRef.current;
		if (!pre) return;
		const resize = () => setWidth(getCowsayMaxWidth(pre));
		resize();
		const observer = new ResizeObserver(resize);
		observer.observe(pre);
		return () => observer.disconnect();
	}, []);

	// Keep the full server-rendered copypasta if the rotation cannot load.
	useEffect(() => {
		let active = true;
		async function randomize() {
			const { copypastas } = await import("../data/copypastas");
			if (!active) return;
			try {
				lastId.current ??= window.sessionStorage.getItem(
					COPYPASTA_LAST_ID_KEY
				);
			} catch {
				// The in-memory ID still prevents repeats without storage.
			}
			const picked = pickCopypasta(copypastas, lastId.current);
			lastId.current = picked.id;
			setParagraphs(picked.paragraphs);
			setError(false);
			try {
				window.sessionStorage.setItem(COPYPASTA_LAST_ID_KEY, picked.id);
			} catch {}
		}
		void randomize().catch(() => {
			if (active && roll > 0) setError(true);
		});
		return () => {
			active = false;
		};
	}, [roll]);

	return (
		<TerminalCommand
			command={
				<button
					type="button"
					className="home-cowsay-random focus-ring"
					onClick={() => setRoll(value => value + 1)}
					aria-controls="cow-output"
					aria-label={t(
						"cowsay --random",
						"cowsay --random – näita juhuslikku tsitaati"
					)}
				>
					cowsay --random <span aria-hidden="true">↵</span>
				</button>
			}
		>
			<blockquote
				className="home-terminal__cowsay"
				id="cow-output"
				lang="en"
			>
				<pre ref={artRef} aria-hidden>
					{cowsay(message, width)}
				</pre>
				<span className="sr-only" aria-live={roll ? "polite" : "off"}>
					{message}
				</span>
			</blockquote>
			{error && (
				<p role="status">
					{t(
						"Couldn’t load a quote. Try again.",
						"Tsitaadi laadimine ebaõnnestus. Proovi uuesti."
					)}
				</p>
			)}
		</TerminalCommand>
	);
}
