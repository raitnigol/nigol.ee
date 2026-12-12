"use client";

import { useEffect, useRef, useState } from "react";
import type { ListeningHistory } from "../lib/listeningHistory";
import { ListeningRetry, type Recovery } from "./ListeningRetry";
import { ArtistList } from "./ArtistList";
import { TrackList } from "./TrackList";

const trackSections = [
	{
		id: "short",
		title: "Top tracks I've listened to in the past month",
		tracksKey: "short" as const,
		artistsKey: "short" as const,
		genreLabel: "Past month"
	},
	{
		id: "medium",
		title: "Top tracks I've listened to in the past 6 months",
		tracksKey: "medium" as const,
		artistsKey: "medium" as const,
		genreLabel: "Past 6 months"
	},
	{
		id: "long",
		title: "Top tracks I've listened to over the past year",
		tracksKey: "long" as const,
		artistsKey: "long" as const,
		genreLabel: "Past year"
	}
];

const ARTISTS_SECTION_INDEX = trackSections.length;

const statHeadingClass = "rr-subheading transition-colors duration-300";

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
						{label} · Genres from my top artists{" · "}
						<span className="text-white">{text}</span>.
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
						<p>{label} · Genres from my top artists</p>
						<p>{text}.</p>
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
	recovery
}: {
	recovery: Recovery;
	history: ListeningHistory | null;
}) {
	const [activeCarousel, setActiveCarousel] = useState(0);
	const genreRangeKey =
		activeCarousel >= ARTISTS_SECTION_INDEX
			? "long"
			: trackSections[activeCarousel]?.artistsKey ?? "long";

	const genreLabel =
		activeCarousel >= ARTISTS_SECTION_INDEX
			? "Past year"
			: trackSections[activeCarousel]?.genreLabel ?? "Past year";

	const genres = history?.genres[genreRangeKey] ?? [];

	return (
		<>
			<TopGenresLine
				label={genreLabel}
				loaded={!!history}
				genres={genres}
				recovery={
					history?.unavailable?.artists.includes(genreRangeKey)
						? recovery
						: undefined
				}
			/>
			{trackSections.map((section, index) => (
				<section
					key={section.id}
					className="mb-4 min-w-0 overflow-hidden"
				>
					<h3
						className={`${statHeadingClass} ${
							activeCarousel === index
								? "text-white"
								: "text-subtle"
						}`}
					>
						{section.title}
					</h3>
					<TrackList
						label={section.title}
						recovery={
							history?.unavailable?.tracks.includes(
								section.tracksKey
							)
								? recovery
								: undefined
						}
						tracks={history?.tracks[section.tracksKey]}
						priority={index === 0}
						isActive={activeCarousel === index}
						onActivate={() => setActiveCarousel(index)}
					/>
				</section>
			))}

			<section className="mb-4 min-w-0 overflow-hidden">
				<h3
					className={`${statHeadingClass} ${
						activeCarousel === ARTISTS_SECTION_INDEX
							? "text-white"
							: "text-subtle"
					}`}
				>
					{"Top artists I've listened to over the past year"}
				</h3>
				<ArtistList
					artists={history?.artists}
					recovery={
						history?.unavailable?.artists.includes("long")
							? recovery
							: undefined
					}
					isActive={activeCarousel === ARTISTS_SECTION_INDEX}
					onActivate={() => setActiveCarousel(ARTISTS_SECTION_INDEX)}
				/>
			</section>
		</>
	);
}
