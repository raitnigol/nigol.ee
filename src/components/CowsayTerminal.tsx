"use client";

import { useEffect, useRef, useState } from "react";
import type { Copypasta } from "../data/copypastas";
import { COPYPASTA_LAST_ID_KEY, pickCopypasta } from "../lib/copypasta";
import { cowsay, getCowsayMaxWidth } from "../lib/cowsay";
import { TerminalCommand } from "./TerminalWindow";

export function CowsayTerminal() {
	const artRef = useRef<HTMLPreElement>(null);
	const commandRef = useRef<HTMLButtonElement>(null);
	const [entry, setEntry] = useState<Copypasta | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(false);
	const [width, setWidth] = useState(32);
	const message = entry?.paragraphs.join("\n\n") ?? "Neko has root access.";

	useEffect(() => {
		const pre = artRef.current;
		if (!pre) return;
		const resize = () => setWidth(getCowsayMaxWidth(pre));
		resize();
		const observer = new ResizeObserver(resize);
		observer.observe(pre);
		return () => observer.disconnect();
	}, []);

	async function randomize() {
		if (loading) return;
		setLoading(true);
		setError(false);
		try {
			const { copypastas } = await import("../data/copypastas");
			let lastId = entry?.id ?? null;
			try {
				lastId ??= window.sessionStorage.getItem(COPYPASTA_LAST_ID_KEY);
			} catch {
				// The current entry still prevents repeats without storage.
			}
			const picked = pickCopypasta(copypastas, lastId);
			setEntry(picked);
			try {
				window.sessionStorage.setItem(COPYPASTA_LAST_ID_KEY, picked.id);
			} catch {}
		} catch {
			setError(true);
		} finally {
			setLoading(false);
		}
	}

	return (
		<TerminalCommand
			command={
				<span className="home-cowsay-actions">
					<button
						type="button"
						ref={commandRef}
						className="focus-ring"
						onClick={randomize}
						aria-disabled={loading}
						aria-controls="cow-output"
					>
						cowsay --random <span aria-hidden="true">↵</span>
					</button>
					{entry && (
						<button
							type="button"
							className="focus-ring"
							disabled={loading}
							onClick={() => {
								setEntry(null);
								setError(false);
								commandRef.current?.focus();
							}}
						>
							Reset
						</button>
					)}
				</span>
			}
		>
			<blockquote className="home-terminal__cowsay" id="cow-output">
				<pre ref={artRef} aria-hidden>
					{cowsay(message, width)}
				</pre>
				<span className="sr-only" aria-live="polite">
					{message}
				</span>
			</blockquote>
			{error && <p role="status">Couldn’t load a quote. Try again.</p>}
		</TerminalCommand>
	);
}
