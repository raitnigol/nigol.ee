import { IntentLink } from "../../components/IntentLink";
import { networkPost } from "../../data/writing";
import { translator, type Locale } from "../../lib/i18n";
import { pageMetadata } from "../../lib/metadata";
import { Walkthrough } from "./Walkthrough";
import "../../styles/network.css";

export function getMetadata(locale: Locale) {
	const t = translator(locale);
	return pageMetadata(
		t("One visit to nigol.ee", "Üks käik lehele nigol.ee"),
		t(
			"Follow a request through DNS, HTTPS and the CDN. See why my profile can appear before the record covers.",
			"Vaata, kuidas DNS, HTTPS ja sisuedastusvõrk lehe avamisel koos töötavad ning miks mu profiil jõuab ekraanile enne plaadikaasi."
		),
		"/network",
		locale
	);
}

export function Network({ locale }: { locale: Locale }) {
	const t = translator(locale);
	return (
		<article className="site-shell site-main network">
			<header>
				<p className="network-command">$ cat network.txt</p>
				<h1>
					{t("One visit to nigol", "Üks käik lehele nigol")}
					<span>.ee</span>
				</h1>
				<p>
					{t(
						"Why can you read my profile before you see the records?",
						"Miks saad mu tutvustust lugeda juba enne, kui plaadid ekraanile ilmuvad?"
					)}
				</p>
			</header>
			<Walkthrough locale={locale} />
			<section
				className="network-notes"
				aria-labelledby="evidence-heading"
			>
				<div>
					<h2 id="evidence-heading">
						{t("What I checked", "Mida ma kontrollisin")}
					</h2>
					<p>
						{locale === "en" && "On "}
						<time dateTime="2026-12-18">
							{t("18 December 2026", "18. detsembril 2026")}
						</time>
						{t(
							", I checked the redirect, homepage and collection responses separately. The DNS and TLS diagrams illustrate the process. This page doesn’t measure your connection.",
							" kontrollisin eraldi ümbersuunamise, avalehe ja plaadikogu päringute vastuseid. DNS-i ja TLS-i joonised selgitavad nende toimimist. See leht sinu ühendust ei mõõda."
						)}
					</p>
					<p>
						{t(
							"The collection response carried",
							"Plaadikogu päringu vastuses oli kirjas"
						)}{" "}
						<code>private, no-store</code>
						{t(
							". The site can still reuse the published catalogue on the server for 60 seconds.",
							". Server saab avaliku plaadikogu andmeid siiski 60 sekundi jooksul korduvalt kasutada."
						)}
					</p>
					<IntentLink className="focus-ring" href={networkPost.path}>
						{t("Read the full article →", "Loe tervet postitust →")}
					</IntentLink>
				</div>
				<div>
					<h2>{t("Check the details", "Vaata lähemalt")}</h2>
					<ul>
						<li>
							<a href="https://www.iana.org/domains/root/db/ee.html">
								{t(
									"IANA’s .ee delegation",
									"Domeeni .ee delegatsioon IANA andmebaasis"
								)}
							</a>
						</li>
						<li>
							<a href="https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work">
								{t(
									"How browsers work",
									"Kuidas brauserid töötavad"
								)}
							</a>
						</li>
						<li>
							<a href="https://vercel.com/docs/headers/response-headers#x-vercel-cache">
								{t(
									"Vercel cache headers",
									"Verceli vahemälu päised"
								)}
							</a>
						</li>
						<li>
							<a href="https://github.com/raitnigol/nigol.ee/blob/a0b9946753685b87a01edc8a684a2abdd4ebd7d8/src/components/HomeShelf.tsx">
								{t(
									"Shelf loading code",
									"Plaadiriiuli laadimise kood"
								)}
							</a>
						</li>
						<li>
							<IntentLink href="/colophon">
								{t(
									"Site build and checks",
									"Veebilehe koostamine ja testimine"
								)}
							</IntentLink>
						</li>
					</ul>
				</div>
			</section>
		</article>
	);
}
