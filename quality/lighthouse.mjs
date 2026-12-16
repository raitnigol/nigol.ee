import { appendFile, readFile } from "node:fs/promises";

const report = [
	"### Homepage Lighthouse",
	"",
	"| Emulation | Performance | Accessibility | Best practices | SEO | LCP | CLS |",
	"| --- | ---: | ---: | ---: | ---: | ---: | ---: |"
];

const mobile = [];
for (const mode of ["mobile-1", "mobile-2", "mobile-3", "desktop"]) {
	const file = "quality/results/" + mode + ".report.json";
	const { categories, audits, runtimeError } = JSON.parse(
		await readFile(file, "utf8")
	);
	if (runtimeError) throw new Error(runtimeError.message);
	const scores = [
		"performance",
		"accessibility",
		"best-practices",
		"seo"
	].map(name => {
		const value = categories[name].score;
		if (typeof value !== "number")
			throw new Error("Missing " + name + " score");
		const score = Math.round(100 * value);
		if (name === "performance") {
			if (score < 90)
				console.log(`::warning::Review ${mode} performance (${score})`);
		} else if (score < 95) {
			console.error(
				`::error::${mode} ${name} dropped below 95 (${score})`
			);
			process.exitCode = 1;
		}
		return score;
	});
	if (mode !== "desktop") mobile.push({ mode, scores });
	else if (process.env.GITHUB_OUTPUT)
		await appendFile(
			process.env.GITHUB_OUTPUT,
			"desktop=" + scores.join("-") + "\n"
		);
	const lcp = audits["largest-contentful-paint"].displayValue;
	const cls = audits["cumulative-layout-shift"].displayValue;
	report.push(`| ${mode} | ${scores.join(" | ")} | ${lcp} | ${cls} |`);
}
// Keep the full set of scores from the median performance run, never the
// best individual category values. Checks above apply to every measurement.
const median = mobile.sort((a, b) => a.scores[0] - b.scores[0])[1];
if (process.env.GITHUB_OUTPUT)
	await appendFile(
		process.env.GITHUB_OUTPUT,
		"mobile=" + median.scores.join("-") + "\n"
	);
report.push(
	"",
	"Mobile run selected for the colophon by median performance — " +
		median.mode +
		".",
	"",
	"Local production build. Performance varies with the runner. Vercel telemetry and remote cover requests are excluded.",
	""
);
console.log(report.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY)
	await appendFile(process.env.GITHUB_STEP_SUMMARY, report.join("\n"));
