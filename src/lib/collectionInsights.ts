import { editionId } from "./recordPath";
import { artistCounts, editionTitle } from "./catalogue";
import { count, type CountPoint, type Series } from "./collectionHistory";
import type { ShelfRecord } from "./shelfRecord";

type Row = Pick<
	ShelfRecord,
	| "id"
	| "edition"
	| "copyId"
	| "artist"
	| "format"
	| "title"
	| "year"
	| "editionConfirmed"
	| "country"
>;

function frequencies(values: string[]) {
	const totals = new Map<string, number>();
	for (const value of values) totals.set(value, (totals.get(value) ?? 0) + 1);
	return Array.from(totals, ([label, value]) => ({ label, value }));
}

// Copies are physical items. A release ID can have multiple copies and the same
// artist/title pair can span several releases. Use the edition comparison's rules.
export function shelfStats(records: readonly Row[], series: Series) {
	const copies = new Map<string, Row>();
	for (const r of records)
		if (series === "all" || r.format === series) copies.set(r.copyId, r);
	const items = [...copies.values()];
	const artists = artistCounts(items).sort((a, b) => b.count - a.count);
	const titles = new Set(
		items.map(r => JSON.stringify([r.artist, editionTitle(r.title)]))
	);
	const editions = new Map<string, Row>();
	for (const row of items) {
		const old = editions.get(editionId(row));
		if (
			!old ||
			(row.editionConfirmed && (!old.editionConfirmed || !old.country))
		)
			editions.set(editionId(row), row);
	}
	const confirmed = [...editions.values()].filter(r => r.editionConfirmed);
	const known = confirmed.flatMap(r =>
		r.country?.trim() ? [r.country.trim()] : []
	);
	// A market can be a region, a country group or "Worldwide". Never split it.
	const territories = frequencies(known).sort(
		(a, b) => b.value - a.value || a.label.localeCompare(b.label, "en")
	);
	const dated = items.flatMap(r =>
		r.year && /^[12]\d{3}$/.test(r.year) ? [r.year.slice(0, 3) + "0s"] : []
	);
	const decades = frequencies(dated).sort((a, b) =>
		a.label.localeCompare(b.label)
	);
	return {
		copies: items.length,
		confirmedCopies: items.filter(r => r.editionConfirmed).length,
		titles: titles.size,
		editions: editions.size,
		artists,
		confirmed: confirmed.length,
		territories,
		known: known.length,
		decades,
		dated: dated.length
	};
}

const localMonth = new Intl.DateTimeFormat("en-GB", {
	timeZone: "Europe/Tallinn",
	year: "numeric",
	month: "2-digit"
});
export type Interval = "month" | "year";

function periodKey(at: number, interval: Interval) {
	const parts = localMonth.formatToParts(at);
	const year = parts.find(p => p.type === "year")!.value;
	return interval === "year"
		? year
		: year + "-" + parts.find(p => p.type === "month")!.value;
}

// The latest count carries forward. A period starts at the preceding close,
// except for the first, which only covers observations from the baseline.
export function periodChanges(
	points: CountPoint[],
	asOf: number,
	series: Series,
	interval: Interval
) {
	const periods = new Map<
		string,
		{ key: string; at: number; opening: number; closing: number }
	>();
	let prior: number | undefined;
	function observe(at: number, closing: number) {
		const key = periodKey(at, interval);
		const row = periods.get(key);
		if (row) row.closing = closing;
		else periods.set(key, { key, at, opening: prior ?? closing, closing });
		prior = closing;
	}
	for (const p of points) observe(p.at, count(p, series));
	const last = points.at(-1);
	if (last && asOf > last.at) observe(asOf, count(last, series));
	return [...periods.values()].reverse();
}

// Never backdate a threshold already passed before observation began.
// For a bulk change, show one observed point and its highest new threshold.
export function milestones(points: CountPoint[], series: Series) {
	const steps: { at: number; threshold: number; observed: number }[] = [];
	let high = 0;
	for (const p of points) {
		const observed = count(p, series);
		const threshold = Math.floor(observed / 25) * 25;
		if (steps.length === 0 || threshold > high) {
			steps.push({
				at: p.at,
				threshold: steps.length ? threshold : 0,
				observed
			});
			high = threshold;
		}
	}
	return steps.reverse();
}
