"use client";
import { localPath, translator } from "../../lib/i18n";
import { useLocale } from "../useLocale";

import Link from "next/link";
import { useMemo, useState } from "react";
import { historyFormats } from "./historyFormats";
import { recordValue } from "../../lib/recordLabels";
import { artistPath, shelfPath } from "../../lib/catalogue";
import {
	milestones,
	periodChanges,
	shelfStats,
	type Interval
} from "../../lib/collectionInsights";
import type { Series, CountPoint } from "../../lib/collectionHistory";
import type { ShelfRecord } from "../../lib/shelfRecord";

const views = ["Artists", "Decades", "Territories", "Changes"] as const;
function Growth({
	points,
	asOf,
	series
}: {
	points: CountPoint[];
	asOf: number;
	series: Series;
}) {
	const locale = useLocale();
	const t = translator(locale);
	const { date, month } = historyFormats[locale];
	const [interval, choose] = useState<Interval>("month");
	const rows = periodChanges(points, asOf, series, interval);
	const steps = milestones(points, series);
	return (
		<div className="insight-growth">
			<div>
				<div
					className="insight-switch"
					role="group"
					aria-label={t("Group changes by", "Rühmita muutused")}
				>
					{(["month", "year"] as const).map(key => (
						<button
							type="button"
							key={key}
							aria-pressed={interval === key}
							onClick={() => choose(key)}
						>
							{key === "month"
								? t("Monthly", "Kuude kaupa")
								: t("Yearly", "Aastate kaupa")}
						</button>
					))}
				</div>
				<table>
					<caption className="rr-sr">
						{t(
							`Net changes in copy count by ${interval}, Tallinn time`,
							interval === "month"
								? "Plaatide arvu muutus kuude kaupa Tallinna aja järgi"
								: "Plaatide arvu muutus aastate kaupa Tallinna aja järgi"
						)}
					</caption>
					<thead>
						<tr>
							<th scope="col">
								{interval === "month"
									? t("Month", "Kuu")
									: t("Year", "Aasta")}
							</th>
							<th scope="col">{t("Start", "Algus")}</th>
							<th scope="col">{t("End", "Lõpp")}</th>
							<th scope="col">{t("Net", "Muutus")}</th>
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
					{t(
						`From ${date.format(
							points[0].at
						)}, Tallinn time. Only periods with recorded counts and the current period are shown.`,
						`Alates ${date.format(
							points[0].at
						)} Tallinna aja järgi. Tabelis on praegune periood ja varasemad perioodid, mille kohta on andmeid.`
					)}
				</p>
			</div>
			<div>
				<h4>{t("Milestones", "Verstapostid")}</h4>
				<ul>
					{steps.map(({ at, threshold, observed }) => (
						<li key={threshold}>
							<span>
								{threshold
									? t("Reached ", "Täitus ")
									: t("First count ", "Esimene loendus ")}
								<strong>{threshold || observed}</strong>
								{threshold > 0 &&
									threshold !== observed &&
									t(
										` (${observed} total)`,
										` (kokku ${observed})`
									)}
							</span>
							<time dateTime={new Date(at).toISOString()}>
								{date.format(at)}
							</time>
						</li>
					))}
				</ul>
				<p>
					{t(
						"New highs in steps of 25, starting after the first count.",
						"Pärast esimest loendust märgin üles iga uue 25 plaadi piiri."
					)}
				</p>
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
	const t = translator(useLocale());
	const max = Math.max(1, ...rows.map(row => row.value));
	return (
		<table className="insight-bars">
			<caption className="rr-sr">
				{t(
					`${label} by number of ${unit.toLowerCase()}`,
					`${label} – ${unit.toLowerCase()}`
				)}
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
	const locale = useLocale();
	const t = translator(locale);
	const titles = {
		Artists: t("Artists", "Artistid"),
		Decades: t("Decades", "Kümnendid"),
		Territories: t("Territories", "Piirkonnad"),
		Changes: t("Changes", "Muutused")
	};
	const [view, choose] = useState<(typeof views)[number]>("Artists");
	const stats = useMemo(() => shelfStats(records, series), [records, series]);
	const withoutTerritory = stats.confirmed - stats.known;
	const unconfirmed = stats.copies - stats.confirmedCopies;
	const undated = stats.copies - stats.dated;
	const figures = [
		[t("Copies", "Eksemplare"), stats.copies],
		[t("Album titles", "Albumeid"), stats.titles],
		[t("Catalogue entries", "Kataloogikirjeid"), stats.editions],
		[t("Artist credits", "Esitajaid"), stats.artists.length]
	] as const;
	return (
		<div className="rr-insights">
			<h3 className="rr-sr">
				{t("Collection statistics", "Plaadikogu statistika")}
			</h3>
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
				aria-label={t("Collection breakdown", "Plaadikogu jaotus")}
			>
				{views.map(v => (
					<button
						type="button"
						key={v}
						aria-pressed={v === view}
						onClick={() => choose(v)}
					>
						{titles[v]}
					</button>
				))}
			</div>
			<div className="insight-body">
				{view === "Changes" ? (
					history?.points.length ? (
						<Growth {...history} series={series} />
					) : (
						<p>
							{t(
								"Changes need a recorded count. The current shelf is still available.",
								"Muutuste näitamiseks on vaja vähemalt üht loendust. Praegust plaadikogu saad endiselt sirvida."
							)}
						</p>
					)
				) : !stats.copies ? (
					<p>
						{t(
							"No copies in this format.",
							"Selles formaadis plaate pole."
						)}
					</p>
				) : view === "Artists" ? (
					<>
						<Breakdown
							label={t(
								"Most collected",
								"Enim esindatud artistid"
							)}
							unit={t("Copies", "Eksemplare")}
							rows={stats.artists.slice(0, 5).map(a => ({
								label: a.artist,
								value: a.count,
								href: localPath(artistPath(a.artist), locale)
							}))}
						/>
						<p>
							{t(
								`I’ve identified the pressing for ${stats.confirmedCopies} of ${stats.copies} copies. These cover ${stats.confirmed} distinct editions. Copies of the same pressing share one catalogue entry.`,
								`${stats.copies} eksemplarist olen ${stats.confirmedCopies} puhul kindlaks teinud, millise väljaandega on tegu. Neid väljaandeid on ${stats.confirmed}. Sama väljaande eksemplaridel on ühine kataloogikirje.`
							)}{" "}
							<Link
								prefetch={false}
								href={localPath("/records/artists", locale)}
							>
								{t("All artists", "Kõik artistid")}
							</Link>
							{unconfirmed > 0 && (
								<>
									{" · "}
									<a
										href={localPath(
											shelfPath({
												format: series,
												query: t(
													"unverified",
													"kontrollimata"
												),
												sort: "artist",
												view: "list"
											}),
											locale
										)}
									>
										{t(
											`Unverified pressings (${unconfirmed})`,
											`Kontrollimata väljaanded (${unconfirmed})`
										)}
									</a>
								</>
							)}
						</p>
					</>
				) : view === "Decades" ? (
					<>
						<Breakdown
							label={t(
								"Album release decade",
								"Albumi ilmumiskümnend"
							)}
							unit={t("Copies", "Eksemplare")}
							rows={stats.decades.map(row => ({
								...row,
								label: t(
									row.label,
									row.label.replace(/s$/, ". aastad")
								)
							}))}
						/>
						<p>
							{t(
								`${stats.dated} of ${stats.copies} copies have an album year. ${undated} unknown. Reissue dates do not change the decade.`,
								`${stats.copies} plaadist on albumi ilmumisaasta teada ${stats.dated} puhul. Teadmata on see ${undated} puhul. Kordusväljaande aasta kümnendit ei muuda.`
							)}
						</p>
					</>
				) : (
					<>
						{stats.territories.length > 0 && (
							<Breakdown
								label={t(
									"Release territory",
									"Väljaande müügipiirkond"
								)}
								unit={t("Editions", "Väljaandeid")}
								rows={stats.territories.map(row => ({
									...row,
									label: recordValue(row.label, locale)
								}))}
							/>
						)}
						<p>
							<strong>
								{stats.known}
								{t(" of ", " / ")}
								{stats.editions}
							</strong>{" "}
							{t(
								"editions have a known release territory.",
								"väljaande puhul on müügipiirkond teada."
							)}{" "}
							{withoutTerritory > 0 &&
								t(
									`${withoutTerritory} confirmed without a territory. `,
									`${withoutTerritory} kinnitatud väljaande müügipiirkond pole teada. `
								)}
							{unconfirmed > 0 &&
								t(
									`${unconfirmed} unconfirmed. `,
									unconfirmed === 1
										? "Kinnitamata on üks väljaanne. "
										: `Kinnitamata on ${unconfirmed} väljaannet. `
								)}
							{t(
								"These are release markets. Pressing locations may differ.",
								"Müügipiirkond ja plaadi tootmiskoht võivad erineda."
							)}
						</p>
					</>
				)}
			</div>
		</div>
	);
}
