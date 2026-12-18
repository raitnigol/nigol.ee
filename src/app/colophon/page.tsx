import next from "next/package.json";
import react from "react/package.json";
import { buildReport, lastVerified } from "../../lib/buildReport";
import { pageMetadata } from "../../lib/metadata";
import { SITE_SOURCE_URL } from "../../lib/site";
import { IntentLink } from "../../components/IntentLink";
import "../../styles/writing.css";

export const dynamic = "force-static";
export const metadata = pageMetadata(
	"Colophon",
	"How nigol.ee is built, tested and deployed. Source code, build details, Lighthouse results and security checks.",
	"/colophon"
);
const categories = ["Performance", "Accessibility", "Best practices", "SEO"];

export default async function Colophon() {
	const sha = process.env.NEXT_PUBLIC_COMMIT_SHA || "";
	const report = await buildReport(sha);
	const audit = report ?? lastVerified;
	const built = new Date();
	const formatted = new Intl.DateTimeFormat("en-GB", {
		dateStyle: "medium",
		timeStyle: "short",
		timeZone: "Europe/Tallinn"
	}).format(built);
	return (
		<div className="site-shell site-main">
			<article className="writing colophon">
				<p className="shell-path" aria-hidden="true">
					$ cat build.txt
				</p>
				<h1>Colophon</h1>
				<p>
					I built nigol.ee with Next.js, React and TypeScript. I keep
					the source on <a href={SITE_SOURCE_URL}>GitHub</a>. Vercel
					builds a preview for each pull request and publishes the
					site when I merge it.
				</p>
				<p>
					<IntentLink href="/network">
						Follow a visit from DNS to the record shelf →
					</IntentLink>
				</p>
				<div className="build-sections">
					<section>
						<h2>Build</h2>
						<dl>
							<div>
								<dt>Next.js</dt>
								<dd>{next.version}</dd>
							</div>
							<div>
								<dt>React</dt>
								<dd>{react.version}</dd>
							</div>
							<div>
								<dt>Commit</dt>
								<dd>
									{sha ? (
										<a
											href={
												SITE_SOURCE_URL +
												"/commit/" +
												sha
											}
										>
											@{sha.slice(0, 7)}
										</a>
									) : (
										"Local build"
									)}
								</dd>
							</div>
							<div>
								<dt>Built in Tallinn time</dt>
								<dd>
									<time dateTime={built.toISOString()}>
										{formatted}
									</time>
								</dd>
							</div>
						</dl>
						<p>
							Typeset in League Spartan and Outfit. The terminal
							uses your system’s monospace font.
						</p>
					</section>
					<section>
						<h2>Homepage checks</h2>
						<table>
							<caption className="sr-only">
								Lighthouse scores out of 100
							</caption>
							<thead>
								<tr>
									<th scope="col">Lighthouse</th>
									<th scope="col">Mobile</th>
									<th scope="col">Desktop</th>
								</tr>
							</thead>
							<tbody>
								{categories.map((name, i) => (
									<tr key={name}>
										<th scope="row">{name}</th>
										<td>{audit.mobile[i]}</td>
										<td>{audit.desktop[i]}</td>
									</tr>
								))}
							</tbody>
						</table>
						<p>
							<a
								href={
									SITE_SOURCE_URL +
									"/actions/runs/" +
									audit.run
								}
							>
								{audit.tests} tests passed
							</a>{" "}
							on {audit.date}.{" "}
							{report
								? "These are lab scores from GitHub Actions. The mobile column shows the middle of three runs ranked by performance."
								: "These lab scores come from an earlier build in GitHub Actions."}
						</p>
					</section>
				</div>
				<section className="build-note">
					<h2>Before a change goes live</h2>
					<p>
						Each pull request gets checked at phone and desktop
						widths. The{" "}
						<a
							href={
								SITE_SOURCE_URL +
								"/actions/workflows/quality.yml"
							}
						>
							test suite
						</a>{" "}
						compares screenshots, tries the search and shelf
						controls, and checks for accessibility issues. It also
						checks that the browser can run the page under its
						Content Security Policy.
					</p>
					<p>
						Inspect the live site on{" "}
						<a href="https://developer.mozilla.org/en-US/observatory/analyze?host=www.nigol.ee">
							MDN HTTP Observatory
						</a>{" "}
						or read{" "}
						<IntentLink href="/blog/building-nigol-ee">
							how the record collection works
						</IntentLink>
						.
					</p>
				</section>
			</article>
		</div>
	);
}
