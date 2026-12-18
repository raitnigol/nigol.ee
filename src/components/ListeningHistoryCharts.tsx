"use client";

import { useEffect, useRef, useState } from "react";
import type { ListeningHistory } from "../lib/listeningHistory";
import { ListeningRetry, type Recovery } from "./ListeningRetry";
import { RankedShelf } from "./collection/RankedShelf";
import type { ShelfRecord } from "../lib/shelfRecord";
import { ChartCarousel } from "./ChartCarousel";
import { translator } from "../lib/i18n";
import { useLocale } from "./useLocale";

const periods = {
	short: { en: "Past month", et: "Viimane kuu", during: "Viimase kuu" },
	medium: {
		en: "Past 6 months",
		et: "Viimased 6 kuud",
		during: "Viimase kuue kuu"
	},
	long: { en: "Past year", et: "Viimane aasta", during: "Viimase aasta" }
};
type Period = keyof typeof periods;
const charts = [
	{ kind: "tracks", range: "short" },
	{ kind: "tracks", range: "medium" },
	{ kind: "tracks", range: "long" },
	{ kind: "artists", range: "long" }
] as const;

function TopGenresLine({
	period,
	genres,
	loaded,
	recovery
}: {
	period: Period;
	genres: string[];
	loaded: boolean;
	recovery?: Recovery;
}) {
	const summary = useRef<HTMLParagraphElement>(null);
	const [clipped, setClipped] = useState(false);
	const locale = useLocale();
	const t = translator(locale);
	const text = new Intl.ListFormat(locale).format(genres);
	const intro = t(
		`Over the ${periods[period].en.toLowerCase()}, I’ve been listening to`,
		`${periods[period].during} jooksul on mul enim kõlanud`
	);
	useEffect(() => {
		const element = summary.current;
		if (!element || !text) return;
		const observer = new ResizeObserver(() => {
			setClipped(element.scrollHeight > element.clientHeight + 1);
		});
		observer.observe(element);
		return () => observer.disconnect();
	}, [text, intro]);

	return (
		<div className="physical-media-section__description">
			<p ref={summary} tabIndex={-1} data-recovery-scope="">
				{recovery && (
					<>
						<span role="status">
							{t(
								"Genres unavailable. ",
								"Žanrid pole saadaval. "
							)}
						</span>
						<ListeningRetry inline recovery={recovery} />
					</>
				)}
				{loaded &&
					!text &&
					!recovery &&
					t(
						"No genres listed for this period.",
						"Selle aja kohta pole žanre märgitud."
					)}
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
						aria-label={t("Show all genres", "Näita kõiki žanre")}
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
							{t("Close", "Sulge")}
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
	const locale = useLocale();
	const [period, setPeriod] = useState<Period>("short");
	return (
		<>
			<TopGenresLine
				period={period}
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
					period={periods[range][locale]}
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
