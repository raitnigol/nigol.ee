"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { artistPath } from "../../lib/catalogue";
import {
	milestones,
	periodChanges,
	shelfStats,
	type Interval
} from "../../lib/collectionInsights";
import type { Series, CountPoint } from "../../lib/collectionHistory";
import type { ShelfRecord } from "../../lib/shelfRecord";

const views = ["Artists", "Decades", "Territories", "Changes"] as const;
const month = new Intl.DateTimeFormat("en-GB", {
	month: "short",
	year: "numeric",
	timeZone: "Europe/Tallinn"
});
const date = new Intl.DateTimeFormat("en-GB", {
	dateStyle: "medium",
	timeZone: "Europe/Tallinn"
});

function Growth({
	points,
	asOf,
	series
}: {
	points: CountPoint[];
	asOf: number;
	series: Series;
}) {
	const [interval, choose] = useState<Interval>("month");
	const rows = periodChanges(points, asOf, series, interval);
	const steps = milestones(points, series);
	return (
		<div className="insight-growth">
			<div>
				<div
					className="insight-switch"
					role="group"
					aria-label="Group changes by"
				>
					{(["month", "year"] as const).map(key => (
						<button
							type="button"
							key={key}
							aria-pressed={interval === key}
							onClick={() => choose(key)}
						>
							{key === "month" ? "Monthly" : "Yearly"}
						</button>
					))}
				</div>
				<table>
					<caption className="rr-sr">
						Net changes in copy count by {interval}, Tallinn time
					</caption>
					<thead>
						<tr>
							<th scope="col">
								{interval === "month" ? "Month" : "Year"}
							</th>
							<th scope="col">Start</th>
							<th scope="col">End</th>
							<th scope="col">Net</th>
						</tr>
					</thead>
					<tbody>
						{rows.map(row => (
							<tr key={row.key}>
								<th scope="row">
									{interval === "month"
										? month.format(row.at)
										: row.key}
								</th>
								<td>{row.opening}</td>
								<td>{row.closing}</td>
								<td>
									{row.closing > row.opening ? "+" : ""}
									{row.closing - row.opening}
								</td>
							</tr>
						))}
					</tbody>
				</table>
				<p>
					From {date.format(points[0].at)}, Tallinn time. Only periods
					with recorded counts and the current period are shown.
				</p>
			</div>
			<div>
				<h4>Milestones</h4>
				<ul>
					{steps.map(({ at, threshold, observed }) => (
						<li key={threshold}>
							<span>
								{threshold ? "Reached " : "First count "}
								<strong>{threshold || observed}</strong>
								{threshold > 0 &&
									threshold !== observed &&
									" (" + observed + " total)"}
							</span>
							<time dateTime={new Date(at).toISOString()}>
								{date.format(at)}
							</time>
						</li>
					))}
				</ul>
				<p>New highs in steps of 25, starting after the first count.</p>
			</div>
		</div>
	);
}

type Line = { label: string; value: number; href?: string };

function Breakdown({
	rows,
	label,
	unit
}: {
	rows: Line[];
	label: string;
	unit: string;
}) {
	const max = Math.max(1, ...rows.map(row => row.value));
	return (
		<table className="insight-bars">
			<caption className="rr-sr">
				{label} by number of {unit.toLowerCase()}
			</caption>
			<thead>
				<tr>
					<th scope="col" colSpan={2}>
						{label}
					</th>
					<th scope="col">{unit}</th>
				</tr>
			</thead>
			<tbody>
				{rows.map(row => (
					<tr key={row.label}>
						<th scope="row">
							{row.href ? (
								<a href={row.href}>{row.label}</a>
							) : (
								row.label
							)}
						</th>
						<td>
							<svg
								aria-hidden="true"
								viewBox="0 0 100 5"
								preserveAspectRatio="none"
							>
								<rect
									width={(100 * row.value) / max}
									height="5"
								/>
							</svg>
						</td>
						<td>{row.value}</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}

export function CollectionInsights({
	records,
	series,
	history
}: {
	records: ShelfRecord[];
	series: Series;
	history?: { points: CountPoint[]; asOf: number };
}) {
	const [view, choose] = useState<(typeof views)[number]>("Artists");
	const stats = useMemo(() => shelfStats(records, series), [records, series]);
	const figures = [
		["Copies", stats.copies],
		["Album titles", stats.titles],
		["Listed editions", stats.editions],
		["Artist credits", stats.artists.length]
	] as const;
	return (
		<div className="rr-insights">
			<h3 className="rr-sr">Collection statistics</h3>
			<dl>
				{figures.map(([name, total]) => (
					<div key={name}>
						<dt>{name}</dt>
						<dd>{total}</dd>
					</div>
				))}
			</dl>
			<div
				className="insight-switch"
				role="group"
				aria-label="Collection breakdown"
			>
				{views.map(v => (
					<button
						type="button"
						key={v}
						aria-pressed={v === view}
						onClick={() => choose(v)}
					>
						{v}
					</button>
				))}
			</div>
			<div className="insight-body">
				{view === "Changes" ? (
					history?.points.length ? (
						<Growth {...history} series={series} />
					) : (
						<p>
							Changes need a recorded count. The current shelf is
							still available.
						</p>
					)
				) : !stats.copies ? (
					<p>No copies in this format.</p>
				) : view === "Artists" ? (
					<>
						<Breakdown
							label="Most collected"
							unit="Copies"
							rows={stats.artists.slice(0, 5).map(a => ({
								label: a.artist,
								value: a.count,
								href: artistPath(a.artist)
							}))}
						/>
						<p>
							{stats.confirmed} of {stats.editions} catalogue
							entries have confirmed edition details. Titles are
							grouped by album name and artist. A joint credit
							counts once.{" "}
							<Link prefetch={false} href="/records/artists">
								All artists →
							</Link>
						</p>
					</>
				) : view === "Decades" ? (
					<>
						<Breakdown
							label="Album release decade"
							unit="Copies"
							rows={stats.decades}
						/>
						<p>
							{stats.dated} of {stats.copies} copies have an album
							year. {stats.copies - stats.dated} unknown. Reissue
							dates do not change the decade.
						</p>
					</>
				) : (
					<>
						{stats.territories.length > 0 && (
							<Breakdown
								label="Release territory"
								unit="Editions"
								rows={stats.territories}
							/>
						)}
						<p>
							<strong>
								{stats.known} of {stats.editions}
							</strong>{" "}
							editions have a known release territory.{" "}
							{stats.confirmed > stats.known &&
								stats.confirmed -
									stats.known +
									" confirmed without a territory. "}
							{stats.editions > stats.confirmed &&
								stats.editions -
									stats.confirmed +
									" unconfirmed. "}
							These are release markets. Pressing locations may
							differ.
						</p>
					</>
				)}
			</div>
		</div>
	);
}
