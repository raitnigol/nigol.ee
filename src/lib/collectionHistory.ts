export type CountPoint = {
	at: number;
	cd: number;
	vinyl: number;
	mixed: number;
};
export type Series = "all" | "cd" | "vinyl" | "mixed";

export function parseCountHistory(data: unknown): CountPoint[] {
	if (!Array.isArray(data) || !data.length)
		throw Error("Missing collection history");
	let previous = 0;
	return data.map(row => {
		const { at, cd, vinyl, mixed } = row ?? {};
		if (
			!Number.isSafeInteger(at) ||
			at < previous ||
			at <= 0 ||
			at > 8640000000000000 ||
			![cd, vinyl, mixed].every(
				n =>
					Number.isSafeInteger(n) &&
					n >= 0 &&
					n <= Number.MAX_SAFE_INTEGER / 3
			)
		)
			throw Error("Invalid collection counts");
		previous = at;
		return { at, cd, vinyl, mixed };
	});
}

export function count(point: CountPoint, series: Series) {
	return series === "all"
		? point.cd + point.vinyl + point.mixed
		: point[series];
}

// Calculate the share at the selected point, including mixed sets in the total.
export function formatShares(point: CountPoint) {
	const total = count(point, "all");
	if (!total) return [];
	const keys = ["cd", "vinyl", "mixed"] as const;
	let offset = 0;
	return keys
		.filter(key => key !== "mixed" || point.mixed > 0)
		.map(key => {
			const share = (100 * point[key]) / total;
			const start = offset;
			offset += share;
			return { key, start, share };
		});
}

// Use the actual time between edits. Counts change in steps, never gradually.
export function countPlot(points: CountPoint[], series: Series, now: number) {
	const first = points[0],
		last = points[points.length - 1];
	const values = points.map(p => count(p, series));
	const high = values.reduce((a, b) => Math.max(a, b));
	const low = values.reduce((a, b) => Math.min(a, b));
	const margin = Math.max(1, Math.ceil((high - low) / 5));
	const bottom = Math.max(0, low - margin),
		top = high + margin;
	const span = Math.max(1, now - first.at, last.at - first.at);
	const x = (at: number) => Math.round((1000 * (at - first.at)) / span);
	const y = (value: number) =>
		Math.round((160 * (top - value)) / (top - bottom));
	const locations = points.map((p, i) => ({ x: x(p.at), y: y(values[i]) }));
	const path =
		locations
			.map(({ x, y }, i) => (i === 0 ? `M0 ${y}` : `H${x}V${y}`))
			.join("") + "H1000";
	return { locations, path, top, bottom };
}
