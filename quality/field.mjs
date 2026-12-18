// Read anonymous totals outside CI. Do not copy raw analytics into artifacts.
import { readFileSync } from "node:fs";
import { fieldResult } from "./health-checks.mjs";

const budgets = JSON.parse(
	readFileSync(new URL("budgets.json", import.meta.url))
);
const paths = new Set(
	Object.keys(budgets).flatMap(path => [
		path,
		path === "/" ? "/et" : "/et" + path
	])
);
const metrics = ["lcpMs", "inpMs", "cls"];
const day = value =>
	typeof value === "string" &&
	/^\d{4}-\d{2}-\d{2}$/.test(value) &&
	Number.isFinite(Date.parse(value)) &&
	new Date(value).toISOString().startsWith(value);

export function fieldReport({ from, to, measurements }) {
	if (!day(from) || !day(to) || from > to || !Array.isArray(measurements))
		throw new Error("Expected a valid date window and route aggregates");
	const results = new Map();
	for (const { path, metric, count, p75 } of measurements) {
		if (!paths.has(path) || !metrics.includes(metric))
			throw new Error("Use a budgeted public path and a known metric");
		if (!results.has(path)) results.set(path, new Map());
		const row = results.get(path);
		if (row.has(metric)) throw new Error("Duplicate aggregate");
		row.set(metric, fieldResult(metric, count, p75));
	}
	function cell(result) {
		if (!result) return "Unavailable";
		if (result.status === "insufficient")
			return "Too few (" + result.count + ")";
		return result.p75 + " (" + result.count + ", " + result.status + ")";
	}
	return [
		"### Real visits · " + from + " to " + to,
		"",
		"75th percentiles. Counts are per path and metric. Fewer than 100 observations give no verdict.",
		"",
		"| Path | LCP ms | INP ms | CLS |",
		"| --- | ---: | ---: | ---: |",
		...Array.from(
			paths,
			path =>
				"| " +
				[
					path,
					...metrics.map(metric =>
						cell(results.get(path)?.get(metric))
					)
				].join(" | ") +
				" |"
		),
		""
	].join("\n");
}

if (import.meta.main) {
	if (!process.argv[2])
		throw new Error("Pass a local JSON file of route aggregates");
	console.log(fieldReport(JSON.parse(readFileSync(process.argv[2], "utf8"))));
}
