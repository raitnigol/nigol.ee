export type Audit = {
	run: number;
	date: string;
	tests: number;
	mobile: number[];
	desktop: number[];
};

// A build can be offline, a preview, or deployed after its artifacts expire.
// Keep the original run link and date visible in those cases.
export const lastVerified: Audit = {
	run: 49841046727,
	date: "2026-12-16",
	tests: 107,
	mobile: [100, 100, 100, 100],
	desktop: [100, 100, 100, 100]
};

export function parseAudit(
	name: string,
	run: number,
	created: string
): Audit | null {
	if (
		!Number.isSafeInteger(run) ||
		run <= 0 ||
		typeof created !== "string" ||
		!Number.isFinite(Date.parse(created))
	)
		return null;
	if (!/^site-quality-[1-9]\d{0,6}(-\d{1,3}){8}$/.test(name)) return null;
	const [tests, ...scores] = name
		.slice("site-quality-".length)
		.split("-")
		.map(Number);
	if (scores.some(n => n > 100)) return null;
	return {
		run,
		tests,
		date: created.slice(0, 10),
		mobile: scores.slice(0, 4),
		desktop: scores.slice(4)
	};
}

const api = "https://api.github.com/repos/raitnigol/nigol.ee";
async function get(path: string) {
	const res = await fetch(api + path, {
		headers: {
			Accept: "application/vnd.github+json",
			"User-Agent": "nigol.ee-colophon"
		},
		signal: AbortSignal.timeout(4500),
		cache: "force-cache"
	});
	if (!res.ok) throw Error("No CI metadata");
	return res.json();
}

// Resolve the PR tested before the squash. Never show another branch's report.
export async function buildReport(sha: string) {
	if (process.env.VERCEL_ENV !== "production" || !/^[a-f0-9]{40}$/.test(sha))
		return null;
	try {
		const pulls = await get("/commits/" + sha + "/pulls");
		const pr = pulls.find(
			(p: { merge_commit_sha: string; merged_at: string }) =>
				p.merge_commit_sha === sha && p.merged_at
		);
		if (!pr?.head?.sha || pr.base.ref !== "main") return null;
		const { artifacts } = await get(
			"/actions/artifacts?per_page=50&deployment=" + sha
		);
		for (const artifact of artifacts) {
			const run = artifact.workflow_run;
			if (
				run?.head_sha !== pr.head.sha ||
				run.repository_id !== pr.base.repo.id ||
				artifact.expired
			)
				continue;
			const result = parseAudit(
				artifact.name,
				run.id,
				artifact.created_at
			);
			if (result) return result;
		}
	} catch {
		/* The report must never block deployment. */
	}
	return null;
}
