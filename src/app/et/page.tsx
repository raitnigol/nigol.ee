import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRightIcon } from "@heroicons/react/16/solid";
import { JsonLd } from "../../components/JsonLd";
import { socials } from "../../data/socials";
import { pageMetadata } from "../../lib/metadata";
import { profileSchema } from "../../lib/profileSchema";
import { EIF_URL, SITE_URL, VOCO_AASTA_TEGIJA_2020_URL } from "../../lib/site";
import "../../styles/home-terminal.scss";
import "../../styles/home-modern.css";
import "../../styles/profile-et.css";

const role = "Infoturbejuht ja süsteemiadministraator";
const employer = "Eesti Interneti Sihtasutus";
const profile = pageMetadata(
	"Rait Nigol — infoturbejuht ja süsteemiadministraator",
	"Juhin Eesti Interneti Sihtasutuses infoturvet ning haldan koos kolleegidega .ee domeeniregistrit ja nimeservereid.",
	"/et"
);
const images = [
	{
		url: SITE_URL + "/et.png",
		width: 1200,
		height: 630,
		alt: "Rait Nigol — Eesti Interneti Sihtasutuse infoturbejuht ja süsteemiadministraator"
	}
];

export const metadata: Metadata = {
	...profile,
	alternates: {
		...profile.alternates,
		languages: { en: "/", et: "/et", "x-default": "/" }
	},
	openGraph: {
		...profile.openGraph,
		locale: "et_EE",
		alternateLocale: "en_US",
		images
	},
	twitter: { ...profile.twitter, images }
};

const estonianProfile = {
	...profileSchema,
	url: SITE_URL + "/et",
	inLanguage: "et",
	mainEntity: {
		...profileSchema.mainEntity,
		jobTitle: role,
		worksFor: { ...profileSchema.mainEntity.worksFor, name: employer }
	}
};

export default function EstonianProfile() {
	return (
		<article className="site-shell site-main home profile-et" lang="et">
			<JsonLd data={estonianProfile} />
			<header className="home-profile" id="profile">
				<div className="home-profile__intro">
					<p className="home-command" aria-hidden="true">
						<span>
							guest@nigol.ee:<b>~</b>$
						</span>{" "}
						whoami
					</p>
					<h1>Rait Nigol</h1>
					<p className="home-profile__role">{role}</p>
					<a
						className="home-profile__employer focus-ring"
						href={EIF_URL}
					>
						{employer}
					</a>
				</div>
				<div className="profile-et__bio">
					<p className="home-profile__bio">
						Aitan tagada, et .ee domeeni teenused töötaksid
						turvaliselt ja tõrgeteta. Vabal ajal kogun vinüülplaate
						ja CD-sid.
					</p>
					<nav className="home-profile__jump" aria-label="Profiil">
						<a href="#work">
							Töö ja tunnustus <span aria-hidden="true">↓</span>
						</a>
						<Link
							prefetch={false}
							href="/#profile"
							hrefLang="en"
							lang="en"
						>
							English <span aria-hidden="true">→</span>
						</Link>
					</nav>
					<div className="home-section__links">
						{socials
							.filter(
								s =>
									s.icon === "linkedin" || s.icon === "github"
							)
							.map(s => (
								<a key={s.icon} href={s.url}>
									{s.name}
									<ArrowUpRightIcon
										className="home-external-arrow"
										aria-hidden="true"
									/>
								</a>
							))}
					</div>
				</div>
			</header>
			<section className="home-section" id="work">
				<div className="home-section__heading">
					<h2>Töö ja tunnustus</h2>
					<p className="home-command" aria-hidden="true">
						<b>$</b> cat work.txt
					</p>
				</div>
				<div className="home-section__copy">
					<p>
						Juhin <strong>Eesti Interneti Sihtasutuses</strong>{" "}
						infoturvet ning haldan koos kolleegidega .ee
						domeeniregistrit ja nimeservereid.
					</p>
					<p>
						Hoian ajakohasena meie infoturbe juhtimissüsteemi ja
						aitasin sihtasutusel saada{" "}
						<strong>ISO/IEC 27001:2022</strong> sertifikaadi.
					</p>
					<p>
						Tartu Kutsehariduskeskuse kutsevõistlusel „Aasta tegija“
						saavutasin IT-süsteemide spetsialisti erialal{" "}
						<a
							className="home-section__external"
							href={VOCO_AASTA_TEGIJA_2020_URL}
						>
							2020. aastal esikoha{" "}
							<ArrowUpRightIcon
								className="home-external-arrow"
								aria-hidden="true"
							/>
						</a>{" "}
						ja 2021. aastal teise koha.
					</p>
					<div className="home-section__links">
						<a href="https://www.internet.ee/domeenid/kuidas-registreerida-ee-domeeni">
							Kuidas registreerida .ee domeeni?
							<ArrowUpRightIcon
								className="home-external-arrow"
								aria-hidden="true"
							/>
						</a>
						<Link
							prefetch={false}
							href="/#work"
							hrefLang="en"
							lang="en"
						>
							Work &amp; awards in English{" "}
							<span aria-hidden="true">→</span>
						</Link>
					</div>
				</div>
			</section>
		</article>
	);
}
