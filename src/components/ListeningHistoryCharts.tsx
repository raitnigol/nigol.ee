"use client";

import { useEffect, useRef, useState } from "react";
import type { ListeningHistory } from "../lib/listeningHistory";
import { ListeningRetry, type Recovery } from "./ListeningRetry";
import { RankedShelf } from "./collection/RankedShelf";
import type { ShelfRecord } from "../lib/shelfRecord";
import { ChartCarousel } from "./ChartCarousel";

const periods = {
	short: "Past month",
	medium: "Past 6 months",
	long: "Past year"
};
type Period = keyof typeof periods;
const charts = [
	{ kind: "tracks", range: "short" },
	{ kind: "tracks", range: "medium" },
	{ kind: "tracks", range: "long" },
	{ kind: "artists", range: "long" }
] as const;

function formatGenreList(names: string[]): string {
	if (names.length === 0) return "";
	if (names.length === 1) return names[0];
	if (names.length === 2) return `${names[0]} and ${names[1]}`;
	return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

function TopGenresLine({
	label,
	genres,
	loaded,
	recovery
}: {
	label: string;
	genres: string[];
	loaded: boolean;
	recovery?: Recovery;
}) {
	const summary = useRef<HTMLParagraphElement>(null);
	const [clipped, setClipped] = useState(false);
	const text = formatGenreList(genres);
	const intro = `Over the ${label.toLowerCase()}, I’ve been listening to`;
	useEffect(() => {
		const element = summary.current;
		if (!element || !text) return;
		const observer = new ResizeObserver(() => {
			setClipped(element.scrollHeight > element.clientHeight + 1);
		});
		observer.observe(element);
		return () => observer.disconnect();
	}, [text, label]);

	return (
		<div className="physical-media-section__description">
			<p ref={summary} tabIndex={-1} data-recovery-scope="">
				{recovery && (
					<>
						<span role="status">Genres unavailable. </span>
						<ListeningRetry inline recovery={recovery} />
					</>
				)}
				{loaded &&
					!text &&
					!recovery &&
					"No genres listed for this period."}
				{text && (
					<>
						{intro} <span className="text-white">{text}</span>.
					</>
				)}
			</p>
			{text && clipped && (
				<>
					<button
						type="button"
						className="rr-genres-more"
						popoverTarget="rr-genres"
						aria-label="Show all genres"
					>
						…
					</button>
					<div id="rr-genres" popover="auto">
						<p>
							{intro} {text}.
						</p>
						<button
							type="button"
							className="rr-link-button"
							popoverTarget="rr-genres"
							popoverTargetAction="hide"
						>
							Close
						</button>
					</div>
				</>
			)}
		</div>
	);
}

export function ListeningHistoryCharts({
	history,
	records,
	recovery
}: {
	recovery: Recovery;
	history: ListeningHistory | null;
	records?: ShelfRecord[];
}) {
	const [period, setPeriod] = useState<Period>("short");
	return (
		<>
			<TopGenresLine
				label={periods[period]}
				loaded={!!history}
				genres={history?.genres[period] ?? []}
				recovery={
					history?.unavailable?.artists.includes(period)
						? recovery
						: undefined
				}
			/>
			{charts.map(({ kind, range }) => (
				<ChartCarousel
					key={kind + range}
					kind={kind}
					period={periods[range]}
					items={
						kind === "tracks"
							? history?.tracks[range]
							: history?.artists
					}
					recovery={
						history?.unavailable?.[kind].includes(range)
							? recovery
							: undefined
					}
					footer={
						kind === "tracks" &&
						records &&
						history &&
						!history.unavailable?.tracks.includes(range) ? (
							<RankedShelf
								tracks={history.tracks[range]}
								records={records}
							/>
						) : null
					}
					onActivate={() => setPeriod(range)}
				/>
			))}
		</>
	);
}
