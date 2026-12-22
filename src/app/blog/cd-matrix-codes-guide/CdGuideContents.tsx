import { translator, type Locale } from "../../../lib/i18n";

const sections = [
	[
		"quick-start",
		"Identify a CD: the quick version",
		"Kiire ülevaade: mida plaadilt vaadata?"
	],
	[
		"how-cds-work",
		"How CDs store and play audio",
		"Kuidas CD heli salvestab ja mängija seda loeb?"
	],
	[
		"making-a-cd",
		"Audio mastering and disc manufacturing",
		"Heli masterdamine ja plaadi tootmine"
	],
	[
		"disc-map",
		"Where to find matrix and IFPI codes",
		"Kus asuvad maatriksi- ja IFPI-koodid?"
	],
	[
		"identifiers",
		"What the different identifiers mean",
		"Mida eri numbrid tähendavad?"
	],
	[
		"sid-codes",
		"Mastering and mould SID codes",
		"Mastering SID ja Mould SID"
	],
	[
		"reading-the-matrix",
		"Reading and recording the matrix",
		"Kuidas pisikest kirja lugeda ja üles märkida?"
	],
	[
		"finding-your-release",
		"Finding your release on Discogs",
		"Õige väljaande leidmine Discogsist"
	],
	[
		"worked-example",
		"A worked identification example",
		"Näide kolme võimaliku vastega"
	],
	[
		"dates-and-first-pressings",
		"Dates, countries and first pressings",
		"Aastaarvud, riigid ja „esimene press”"
	],
	[
		"variants-and-releases",
		"Variants and separate releases",
		"Variant või eraldi väljaanne?"
	],
	["pressed-or-cdr", "Pressed CDs and CD-Rs", "Pressitud CD või CD-R?"],
	[
		"pressing-and-sound",
		"Sound differences and accurate ripping",
		"Heli võrdlemine ja plaadi kopeerimine"
	],
	[
		"special-cases",
		"Hidden audio and special formats",
		"Peidetud lood ja eriformaadid"
	],
	[
		"condition-and-authenticity",
		"Authenticity, condition and storage",
		"Originaalsus, seisukord ja hoidmine"
	],
	[
		"collection-checklist",
		"A collection checklist",
		"Mida enda kogu jaoks kirja panna?"
	],
	["sources", "Sources and further reading", "Allikad ja edasilugemine"]
] as const;

export function CdGuideContents({ locale }: { locale: Locale }) {
	const t = translator(locale);
	return (
		<nav
			className="cd-toc"
			aria-label={t("In this guide", "Artikli sisukord")}
		>
			<p className="cd-toc-heading">
				<strong>{t("In this guide", "Sisukord")}</strong>
			</p>
			<ol>
				{sections.map(([id, en, et]) => (
					<li key={id}>
						<a href={`#${id}`}>{t(en, et)}</a>
					</li>
				))}
			</ol>
		</nav>
	);
}
