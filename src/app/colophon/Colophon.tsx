import next from "next/package.json";
import react from "react/package.json";
import { buildReport, lastVerified } from "../../lib/buildReport";
import { translator, type Locale } from "../../lib/i18n";
import { pageMetadata } from "../../lib/metadata";
import { SITE_SOURCE_URL } from "../../lib/site";
import { IntentLink } from "../../components/IntentLink";
import { firstPost } from "../../data/writing";
import "../../styles/writing.css";

export function getMetadata(locale: Locale) {
	const t = translator(locale);
	return pageMetadata(
		t("Colophon", "Veebilehest"),
		t(
			"How nigol.ee is built, tested and deployed. Source code, build details, Lighthouse results and security checks.",
			"Kuidas ma nigol.ee-d arendan, testin ja avaldan. Lähtekood, versioonid, Lighthouse’i tulemused ja turvakontrollid."
		),
		"/colophon",
		locale
	);
}

export async function Colophon({ locale }: { locale: Locale }) {
	const t = translator(locale);
	const categories = [
		t("Performance", "Jõudlus"),
		t("Accessibility", "Ligipääsetavus"),
		t("Best practices", "Head tavad"),
		"SEO"
	];
	const sha = process.env.NEXT_PUBLIC_COMMIT_SHA || "";
	const report = await buildReport(sha);
	const audit = report ?? lastVerified;
	const built = new Date();
	const formatted = new Intl.DateTimeFormat(t("en-GB", "et-EE"), {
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
				<h1>{t("Colophon", "Veebilehest")}</h1>
				<p>
					{t(
						"I built nigol.ee with Next.js, React and TypeScript. I keep the source on",
						"Kasutasin nigol.ee tegemiseks Next.js-i, Reacti ja TypeScripti. Lähtekoodi hoian"
					)}{" "}
					<a href={SITE_SOURCE_URL}>{t("GitHub", "GitHubis")}</a>
					{t(
						". Vercel builds a preview for each pull request and publishes the site when I merge it.",
						". Iga muudatusettepaneku jaoks loob Vercel eelvaate. Kui liidan muudatused põhiharusse, avaldab Vercel lehe uue versiooni."
					)}
				</p>
				<p>
					<IntentLink href="/network">
						{t(
							"Follow a visit from DNS to the record shelf →",
							"Jälgi päringu teekonda DNS-ist plaadiriiulini →"
						)}
					</IntentLink>
				</p>
				<div className="build-sections">
					<section>
						<h2>{t("Build", "Veebilehe versioon")}</h2>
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
								<dt>{t("Commit", "Muudatus")}</dt>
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
										t("Local build", "Kohalik versioon")
									)}
								</dd>
							</div>
							<div>
								<dt>
									{t(
										"Built in Tallinn time",
										"Koostatud Tallinna aja järgi"
									)}
								</dt>
								<dd>
									<time dateTime={built.toISOString()}>
										{formatted}
									</time>
								</dd>
							</div>
						</dl>
						<p>
							{t(
								"Typeset in League Spartan and Outfit. The terminal uses your system’s monospace font.",
								"Kasutan kirjatüüpe League Spartan ja Outfit. Terminalis näed oma seadme fikseeritud laiusega kirja."
							)}
						</p>
					</section>
					<section>
						<h2>{t("Homepage checks", "Avalehe testid")}</h2>
						<table>
							<caption className="sr-only">
								{t(
									"Lighthouse scores out of 100",
									"Lighthouse’i tulemused 100 punkti skaalal"
								)}
							</caption>
							<thead>
								<tr>
									<th scope="col">Lighthouse</th>
									<th scope="col">
										{t("Mobile", "Telefon")}
									</th>
									<th scope="col">
										{t("Desktop", "Arvuti")}
									</th>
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
								{t(
									`${audit.tests} tests passed`,
									`${audit.tests} testi läbitud`
								)}
							</a>{" "}
							{locale === "en" && "on "}
							<time className="audit-date" dateTime={audit.date}>
								{t(
									audit.date,
									audit.date.split("-").reverse().join(".")
								)}
							</time>
							.{" "}
							{report
								? t(
										"These are lab scores from GitHub Actions. The mobile column shows the middle of three runs ranked by performance.",
										"Tulemused pärinevad GitHub Actionsi testkeskkonnast. Telefoni veerus näed selle testi tulemusi, mis jäi kolmest katsest jõudluse poolest teisele kohale."
								  )
								: t(
										"These lab scores come from an earlier build in GitHub Actions.",
										"Need tulemused pärinevad lehe varasema versiooni testidest GitHub Actionsis."
								  )}
						</p>
					</section>
				</div>
				<section className="build-note">
					<h2>
						{t(
							"Before a change goes live",
							"Enne muudatuste avaldamist"
						)}
					</h2>
					<p>
						{t(
							"Each pull request gets checked at phone and desktop widths. The",
							"Iga muudatus läbib kontrolli nii telefoni kui ka arvuti ekraanilaiusel."
						)}{" "}
						<a
							href={
								SITE_SOURCE_URL +
								"/actions/workflows/quality.yml"
							}
						>
							{t("test suite", "Automaattestid")}
						</a>{" "}
						{t(
							"compares screenshots, tries the search and shelf controls, and checks for accessibility issues. It also checks that the browser can run the page under its Content Security Policy.",
							"võrdlevad kuvatõmmiseid, kontrollivad otsingu ja plaadiriiuli nuppude tööd ning otsivad ligipääsetavuse probleeme. Samuti veenduvad need, et sisuturbereeglid (CSP) ei takistaks lehe tööd brauseris."
						)}
					</p>
					<p>
						{t(
							"Inspect the live site on",
							"Kontrolli avaliku lehe turvapäiseid teenuses"
						)}{" "}
						<a href="https://developer.mozilla.org/en-US/observatory/analyze?host=www.nigol.ee">
							MDN HTTP Observatory
						</a>{" "}
						{t("or read", "või loe,")}{" "}
						<IntentLink href={firstPost.path}>
							{t(
								"how the record collection works",
								"kuidas plaadikogu töötab"
							)}
						</IntentLink>
						.
					</p>
				</section>
			</article>
		</div>
	);
}
