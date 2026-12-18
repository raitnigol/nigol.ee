"use client";

import { useEffect, useState, useLayoutEffect, useRef } from "react";
import { useInView } from "react-intersection-observer";
import { mergeHistory, type ListeningHistory } from "../lib/listeningHistory";
import { focusRecoveredContent, ListeningRetry } from "./ListeningRetry";
import { ListeningHistoryCharts } from "./ListeningHistoryCharts";

import type { ShelfRecord } from "../lib/shelfRecord";
import { translator } from "../lib/i18n";
import { useLocale } from "./useLocale";

export function SpotifyListeningSection({
	records
}: {
	records: ShelfRecord[];
}) {
	const t = translator(useLocale());
	const { ref: rootRef, inView: shouldFetch } = useInView({
		rootMargin: "320px 0px",
		triggerOnce: true,
		fallbackInView: true
	});
	const [topMusic, setTopMusic] = useState<ListeningHistory | null>(null);
	const [loadFailed, setLoadFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);
	const [pending, setPending] = useState(false);
	const trigger = useRef<HTMLButtonElement | null>(null);
	const focusAfterRetry = useRef<HTMLElement | null>(null);
	function retry(button: HTMLButtonElement) {
		trigger.current = button;

		setPending(true);
		setAttempt(n => n + 1);
	}

	useLayoutEffect(() => {
		const target = focusAfterRetry.current;
		focusAfterRetry.current = null;
		if (target) focusRecoveredContent(target);
	}, [topMusic]);

	useEffect(() => {
		if (!shouldFetch) return;
		const controller = new AbortController();
		const timeout = window.setTimeout(() => {
			controller.abort();
			setPending(false);
			setLoadFailed(true);
		}, 15000);

		fetch("/api/topMusic?view=history", { signal: controller.signal })
			.then(async response => {
				if (!response.ok) throw new Error("Spotify request failed");
				return response.json() as Promise<ListeningHistory>;
			})
			.then(info => {
				if (controller.signal.aborted) return;
				// Only transfer focus if the retry still owns it when the response arrives.
				const button = trigger.current;
				if (button && button === document.activeElement)
					focusAfterRetry.current = button.closest<HTMLElement>(
						"[data-recovery-scope]"
					);
				trigger.current = null;
				setLoadFailed(false);
				setTopMusic(previous => mergeHistory(previous, info));
			})
			.catch(() => {
				if (!controller.signal.aborted) setLoadFailed(true);
			})
			.finally(() => {
				window.clearTimeout(timeout);
				if (!controller.signal.aborted) setPending(false);
			});

		return () => {
			window.clearTimeout(timeout);
			controller.abort();
		};
	}, [shouldFetch, attempt]);

	return (
		<>
			<h2 id="spotify-listening-heading" className="rr-heading">
				{t("My Spotify listening", "Mida ma Spotifys kuulan")}
			</h2>
			<div className="rr-history" ref={rootRef} data-recovery-scope="">
				<span className="rr-sr" aria-live="polite">
					{pending
						? t(
								"Retrying Spotify…",
								"Proovin uuesti Spotifyga ühendust saada…"
						  )
						: attempt && loadFailed
						? t(
								"Spotify is still unavailable.",
								"Spotify pole endiselt kättesaadav."
						  )
						: ""}
				</span>
				{/* Keep the chart boxes in flow even if the request fails below the fold. */}
				{loadFailed && !topMusic && (
					<div className="rr-history-error">
						<div>
							<p role="status">
								{t(
									"Spotify listening data is temporarily unavailable.",
									"Spotify kuulamisajalugu pole praegu saadaval."
								)}
							</p>
							<ListeningRetry recovery={{ retry, pending }} />
							<a href="#rr-manifesto-title">
								{t(
									"Skip listening history",
									"Jäta kuulamisajalugu vahele"
								)}
							</a>
						</div>
					</div>
				)}
				<div
					className="physical-media-spotify"
					aria-busy={
						pending || (shouldFetch && !topMusic && !loadFailed)
					}
					inert={!topMusic}
				>
					<ListeningHistoryCharts
						history={topMusic}
						records={records}
						recovery={{ retry, pending }}
					/>
				</div>
			</div>
		</>
	);
}
