"use client";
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

const date = new Intl.DateTimeFormat("en-GB", {
	dateStyle: "medium",
	timeZone: "Europe/Tallinn"
});
const stamp = new Intl.DateTimeFormat("en-GB", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "Europe/Tallinn"
});
const labels = {
	all: "All records",
	cd: "CDs",
	vinyl: "Vinyl",
	mixed: "Mixed sets"
};
function amount(point: CountPoint, series: Series) {
	const n = count(point, series);
	const unit = {
		all: "record",
		cd: "CD",
		vinyl: "vinyl record",
		mixed: "mixed set"
	}[series];
	return n + " " + unit + (n === 1 ? "" : "s");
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
				<h2 id="history-heading">Collection history</h2>
				{first && <p>Since {date.format(first.at)}</p>}
			</header>
			<div
				className="history-keys"
				role="group"
				aria-label="Show collection history by format"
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
						<span>Now</span>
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
											<strong>{share.toFixed(1)}%</strong>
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
										since the first count
									</p>
									<label>
										Explore changes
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
												amount(active, series)
											}
										/>
									</label>
									<output>
										{stamp.format(active.at)} ·{" "}
										{amount(active, series)}
									</output>
								</>
							)}
						</figcaption>
					)}
					{error && <p>Showing the last available count.</p>}
				</figure>
			) : (
				<p className="history-state">
					{error ? (
						<>
							History is unavailable.{" "}
							<button
								className="rr-link-button"
								type="button"
								onClick={() => mutate()}
							>
								Retry
							</button>
						</>
					) : (
						"Loading history…"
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
