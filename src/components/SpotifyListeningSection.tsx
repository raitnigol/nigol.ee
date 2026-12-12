"use client";

import { useEffect, useState } from "react";
import { useInView } from "react-intersection-observer";
import { mergeHistory, type ListeningHistory } from "../lib/listeningHistory";
import { ListeningHistoryCharts } from "./ListeningHistoryCharts";

export function SpotifyListeningSection() {
	const { ref: rootRef, inView: shouldFetch } = useInView({
		rootMargin: "320px 0px",
		triggerOnce: true,
		fallbackInView: true
	});
	const [topMusic, setTopMusic] = useState<ListeningHistory | null>(null);
	const [loadFailed, setLoadFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);
	const [pending, setPending] = useState(false);
	function retry() {
		setLoadFailed(false);
		setPending(true);
		setAttempt(n => n + 1);
	}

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
				if (!controller.signal.aborted)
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
				My Spotify listening
			</h2>
			<div className="rr-history" ref={rootRef}>
				{/* Keep the chart boxes in flow even if the request fails below the fold. */}
				{loadFailed && !topMusic && (
					<div className="rr-history-error">
						<div>
							<p role="status">
								Spotify listening data is temporarily
								unavailable.
							</p>
							<button
								type="button"
								className="rr-button"
								onClick={retry}
							>
								Try again
							</button>
							<a href="#rr-manifesto-title">
								Skip listening history
							</a>
						</div>
					</div>
				)}
				<div
					className="physical-media-spotify"
					aria-busy={shouldFetch && !topMusic && !loadFailed}
					inert={!topMusic}
				>
					<ListeningHistoryCharts
						history={topMusic}
						recovery={{ retry, pending }}
					/>
				</div>
			</div>
		</>
	);
}
