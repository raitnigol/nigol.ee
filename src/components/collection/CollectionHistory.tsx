"use client";
import { translator, type Locale } from "../../lib/i18n";
import { useLocale } from "../useLocale";

import { CollectionInsights } from "./CollectionInsights";
import type { ShelfRecord } from "../../lib/shelfRecord";
import { useState } from "react";
import useSWR from "swr";
import { useInView } from "react-intersection-observer";
import {
	count,
	countPlot,
	formatShares,
	type CountPoint,
	type Series
} from "../../lib/collectionHistory";

import { formatLabels, unit } from "./collectionLabels";
import { historyFormats } from "./historyFormats";

function amount(point: CountPoint, series: Series, locale: Locale) {
	const n = count(point, series);
	return `${n} ${unit(series, n, locale)}`;
}
async function load(
	url: string
): Promise<{ points: CountPoint[]; asOf: number }> {
	const res = await fetch(url, { signal: AbortSignal.timeout(17000) });
	if (!res.ok) throw Error("History unavailable");
	return res.json();
}
export function CollectionHistory({
	counts,
	records
}: {
	records: ShelfRecord[];
	counts: Record<Series, number>;
}) {
	const locale = useLocale();
	const t = translator(locale);
	const { date, stamp, decimal } = historyFormats[locale];
	const labels = {
		...formatLabels[locale],
		all: t("All records", "Kõik plaadid")
	};
	const { ref, inView } = useInView({
		rootMargin: "450px",
		fallbackInView: true
	});
	const { data, error, mutate } = useSWR(
		inView ? "/api/collection-history" : null,
		load,
		{
			keepPreviousData: true,
			refreshInterval: 60000,
			shouldRetryOnError: false
		}
	);
	const [series, select] = useState<Series>("all");
	const [focus, setFocus] = useState<number | null>(null);
	const points = data?.points ?? [];
	const first = points[0],
		latest = points.at(-1);
	const index = Math.min(focus ?? points.length - 1, points.length - 1);
	const active = points[index];
	const plot = data && first ? countPlot(points, series, data.asOf) : null;
	const change = latest ? count(latest, series) - count(first, series) : 0;
	const shares = series === "all" && active ? formatShares(active) : [];
	const hasMixed = counts.mixed > 0 || points.some(p => p.mixed);
	return (
		<section
			className="rr-section rr-history"
			id="collection-history"
			data-series={series}
			aria-labelledby="history-heading"
			ref={ref}
		>
			<header>
				<h2 id="history-heading">
					{t("Collection history", "Plaadikogu ajalugu")}
				</h2>
				{first && (
					<p>
						{t("Since", "Alates")} {date.format(first.at)}
					</p>
				)}
			</header>
			<div
				className="history-keys"
				role="group"
				aria-label={t(
					"Show collection history by format",
					"Näita plaadikogu ajalugu formaadi kaupa"
				)}
			>
				{(Object.keys(labels) as Series[]).map(key =>
					key === "mixed" && !hasMixed ? null : (
						<button
							type="button"
							data-series={key}
							aria-pressed={series === key}
							key={key}
							onClick={() => {
								select(key);
								setFocus(null);
							}}
						>
							{labels[key]}{" "}
							<strong>
								{latest ? count(latest, key) : counts[key]}
							</strong>
						</button>
					)
				)}
			</div>
			{plot && data ? (
				<figure>
					<div className="history-plot" aria-hidden="true">
						<div>
							<span>{plot.top}</span>
							<span>{plot.bottom}</span>
						</div>
						<svg viewBox="0 0 1000 160" preserveAspectRatio="none">
							<path
								className="history-guides"
								d="M0 0H1000M0 80H1000M0 160H1000"
								vectorEffect="non-scaling-stroke"
							/>
							<path
								d={plot.path + "V160H0Z"}
								fill="currentColor"
								opacity=".075"
							/>
							<path
								d={plot.path}
								fill="none"
								stroke="currentColor"
								strokeWidth="2"
								vectorEffect="non-scaling-stroke"
							/>
							<path
								d={`M${plot.locations[index].x} 160V${plot.locations[index].y}`}
								stroke="currentColor"
								strokeDasharray="3 4"
								vectorEffect="non-scaling-stroke"
							/>
						</svg>
						<svg className="history-dot" aria-hidden="true">
							<circle
								cx={plot.locations[index].x / 10 + "%"}
								cy={plot.locations[index].y / 1.6 + "%"}
								r="5"
								fill="currentColor"
							/>
						</svg>
					</div>
					<div className="history-dates" aria-hidden="true">
						<span>{date.format(first.at)}</span>
						<span>{t("Now", "Praegu")}</span>
					</div>
					{(shares.length > 0 || points.length > 1) && (
						<figcaption>
							{shares.length > 0 && (
								<div className="history-split">
									<svg
										aria-hidden="true"
										viewBox="0 0 100 1"
										preserveAspectRatio="none"
									>
										{shares.map(({ key, start, share }) => (
											<rect
												data-series={key}
												fill="currentColor"
												key={key}
												x={start}
												y={0}
												width={share}
												height={1}
											/>
										))}
									</svg>
									{shares.map(({ key, share }) => (
										<span key={key} data-series={key}>
											{labels[key]}{" "}
											<strong>
												{decimal.format(share)}%
											</strong>
										</span>
									))}
								</div>
							)}
							{points.length > 1 && (
								<>
									<p>
										<strong>
											{change > 0 ? "+" : ""}
											{change}
										</strong>{" "}
										{t(
											"since the first count",
											"võrreldes esimese loendusega"
										)}
									</p>
									<label>
										{t("Explore changes", "Vaata muutusi")}
										<input
											type="range"
											min="0"
											max={points.length - 1}
											value={index}
											onChange={e =>
												setFocus(
													Number(
														e.currentTarget.value
													)
												)
											}
											aria-valuetext={
												stamp.format(active.at) +
												" — " +
												amount(active, series, locale)
											}
										/>
									</label>
									<output>
										{stamp.format(active.at)} ·{" "}
										{amount(active, series, locale)}
									</output>
								</>
							)}
						</figcaption>
					)}
					{error && (
						<p>
							{t(
								"Showing the last available count.",
								"Näitan viimast teadaolevat seisu."
							)}
						</p>
					)}
				</figure>
			) : (
				<p className="history-state">
					{error ? (
						<>
							{t(
								"History is unavailable.",
								"Ajalugu pole praegu saadaval."
							)}{" "}
							<button
								className="rr-link-button"
								type="button"
								onClick={() => mutate()}
							>
								{t("Retry", "Proovi uuesti")}
							</button>
						</>
					) : (
						t("Loading history…", "Laadin ajalugu…")
					)}
				</p>
			)}
			<CollectionInsights
				records={records}
				series={series}
				history={data}
			/>
		</section>
	);
}
