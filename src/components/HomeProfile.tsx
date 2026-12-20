import Image from "next/image";
import { type Locale, translator } from "../lib/i18n";
import { profileText } from "../lib/profileSchema";
import { ArrowUpRightIcon } from "@heroicons/react/16/solid";
import { socials } from "../data/socials";
import { plinthHref } from "../lib/plinthLink";
import {
	EE_DOMAIN_REGISTER_URL,
	EIF_URL,
	VOCO_AASTA_TEGIJA_2020_URL
} from "../lib/site";
import { IntentLink } from "./IntentLink";
import { SocialIconLink } from "./SocialIconLink";
import { TerminalWindow } from "./TerminalWindow";

function ProjectSpotlight({ locale }: { locale: Locale }) {
	const t = translator(locale);
	const room = plinthHref();
	return (
		<TerminalWindow
			id="projects"
			title="guest@nigol.ee — ssh"
			ariaLabel={t("Featured project", "Esiletõstetud projekt")}
		>
			<p className="home-command" aria-hidden="true">
				<span>
					~ <b>$</b>
				</span>{" "}
				cat projects.txt
			</p>
			<div className="home-project">
				<div className="home-project__intro">
					<div className="home-project__art" aria-hidden="true">
						<div className="home-project__record">
							<div className="home-project__sleeve">Plinth</div>
						</div>
						{room && (
							<Image
								className="home-project__preview"
								src="/images/plinth/room-dusk.jpg"
								width={864}
								height={482}
								sizes="(max-width: 42rem) 45vw, 15rem"
								alt=""
							/>
						)}
					</div>
					<div>
						<h2>Plinth</h2>
						<p>
							{room
								? t(
										"Step into my 3D listening room, pick a record off the shelf and put it on the turntable.",
										"Astu minu 3D-kuulamistuppa, vali riiulilt plaat ja pane see mängima."
								  )
								: t(
										"I’m building a 3D listening room for my collection of vinyl and CDs. You can browse the catalogue here.",
										"Ehitan oma vinüülplaatidele ja CD-dele 3D-kuulamistuba. Seni saad siin minu plaadikogu sirvida."
								  )}
						</p>
					</div>
				</div>
				<div className="home-project__actions">
					{room && (
						<IntentLink
							href={room}
							className="home-project__link focus-ring"
						>
							{t("Enter Plinth in 3D", "Ava Plinth 3D-s")}{" "}
							<span aria-hidden="true">→</span>
						</IntentLink>
					)}
					<IntentLink
						href="/physical-media"
						className="home-project__link focus-ring"
					>
						{t("Browse collection", "Sirvi plaadikogu")}{" "}
						<span aria-hidden="true">→</span>
					</IntentLink>
				</div>
			</div>
		</TerminalWindow>
	);
}

export function HomeProfile({ locale = "en" }: { locale?: Locale }) {
	const t = translator(locale);
	const person = profileText(locale);
	return (
		<div className="home-profile" id="profile">
			<div className="home-profile__intro">
				<p className="home-command" aria-hidden="true">
					<span>
						guest@nigol.ee:<b>~</b>$
					</span>{" "}
					whoami
				</p>
				<h1>Rait Nigol</h1>
				<p className="home-profile__role">
					{person.title} <br />
					{person.secondTitle}
				</p>
				<a
					className="home-profile__employer focus-ring"
					href={EIF_URL}
					target="_blank"
					rel="noopener noreferrer"
				>
					{person.employer}
				</a>
				<p className="home-profile__bio">
					{t(
						"I help run and secure the systems behind Estonia’s .ee domain. Outside work, I collect vinyl and CDs.",
						"Aitan tagada, et Eesti .ee domeeni teenused töötaksid turvaliselt ja tõrgeteta. Vabal ajal kogun vinüülplaate ja CD-sid."
					)}
				</p>
				<nav
					className="home-profile__jump"
					aria-label={t("On this page", "Sellel lehel")}
				>
					<a href="#work">
						{t("Work", "Töö")} <span aria-hidden="true">↓</span>
					</a>
					<a href="#about">
						{t("About", "Minust")} <span aria-hidden="true">↓</span>
					</a>
					<a
						href="#music"
						aria-label={t(
							"Music and art on this page",
							"Muusika ja kunst sellel lehel"
						)}
					>
						{t("Music", "Muusika")}{" "}
						<span aria-hidden="true">↓</span>
					</a>
				</nav>
			</div>
			<nav
				className="home-profiles"
				aria-label={t("Social profiles", "Minu profiilid")}
				id="links"
			>
				{socials.map(profile => (
					<SocialIconLink
						key={profile.icon}
						{...profile}
						locale={locale}
					/>
				))}
			</nav>
			<ProjectSpotlight locale={locale} />
		</div>
	);
}

function SectionTitle({ title, file }: { title: string; file: string }) {
	return (
		<div className="home-section__heading">
			<h2>{title}</h2>
			<p className="home-command" aria-hidden="true">
				<b>$</b> cat {file}.txt
			</p>
		</div>
	);
}

export function HomeDetails({ locale = "en" }: { locale?: Locale }) {
	const t = translator(locale);
	return (
		<>
			<section className="home-section" id="work">
				<SectionTitle
					title={t("Work & awards", "Töö ja tunnustus")}
					file="work"
				/>
				<div className="home-section__copy">
					<p>
						{t("I lead information security at the", "Juhin")}{" "}
						<strong>
							{t(
								"Estonian Internet Foundation",
								"Eesti Interneti Sihtasutuses"
							)}
						</strong>{" "}
						{t(
							"and help run the .ee domain registry and its DNS infrastructure.",
							"infoturvet ning haldan koos kolleegidega .ee domeeniregistrit ja nimeservereid."
						)}
					</p>
					<p>
						{t(
							"I maintain the foundation’s information security management system and helped it earn",
							"Hoian ajakohasena meie infoturbe juhtimissüsteemi ja aitasin sihtasutusel saada"
						)}{" "}
						<strong>ISO/IEC 27001:2022</strong>{" "}
						{t("certification.", "sertifikaadi.")}
					</p>
					<p>
						{t(
							"I placed first in the IT Systems Specialist category at",
							"Tartu Kutsehariduskeskuse kutsevõistlusel „Aasta tegija“ saavutasin IT-süsteemide spetsialisti erialal"
						)}{" "}
						<a
							className="home-section__external"
							href={VOCO_AASTA_TEGIJA_2020_URL}
							target="_blank"
							rel="noopener noreferrer"
						>
							{t(
								"VOCO Aasta Tegija in 2020",
								"2020. aastal esikoha"
							)}{" "}
							<ArrowUpRightIcon
								className="home-external-arrow"
								aria-hidden="true"
							/>
						</a>{" "}
						{t(
							"and second in 2021.",
							"ja 2021. aastal teise koha."
						)}
					</p>
					<div className="home-section__links">
						<a
							href={t(
								EE_DOMAIN_REGISTER_URL,
								"https://www.internet.ee/domeenid/kuidas-registreerida-ee-domeeni"
							)}
							target="_blank"
							rel="noopener noreferrer"
						>
							{t(
								"Register a .ee domain",
								"Kuidas registreerida .ee domeeni?"
							)}{" "}
							<ArrowUpRightIcon
								className="home-external-arrow"
								aria-hidden="true"
							/>
						</a>
					</div>
				</div>
			</section>
			<section className="home-section" id="about">
				<SectionTitle
					title={t("Beyond work", "Väljaspool tööd")}
					file="about"
				/>
				<div className="home-section__copy">
					<p>
						{t("I co-founded", "Olen ettevõtte")}{" "}
						<strong>Tasub Jantida OÜ</strong>{" "}
						{t(
							"and have been a shareholder and member of its management board.",
							"kaasasutaja ning olen olnud selle osanik ja juhatuse liige."
						)}
					</p>
					<p>
						{t(
							"Since 2016, I’ve helped people trade in gaming communities, handling",
							"Alates 2016. aastast olen mängukogukondades vahendanud"
						)}{" "}
						<span className="home-section__volume">
							{t(
								"over 1,000 successful transactions",
								"üle 1000 eduka tehingu"
							)}
						</span>{" "}
						{t(
							"worth more than €50,000 in total.",
							"koguväärtusega üle 50 000 euro."
						)}
					</p>
				</div>
			</section>
			<section className="home-section" id="music">
				<SectionTitle
					title={t("Music & art", "Muusika ja kunst")}
					file="music"
				/>
				<div className="home-section__copy">
					<p>
						{t("I founded", "Asutasin Tartus loomekollektiivi")}{" "}
						<IntentLink href="/music" className="pohhu-wordmark">
							$.pohhu¥
						</IntentLink>
						{t(
							", a creative collective from Tartu. You can listen to our music, browse my collection or explore my digital art.",
							". Siin saad kuulata meie muusikat, sirvida minu plaadikogu ja vaadata mu digikunsti."
						)}
					</p>
					<div className="home-section__links">
						<IntentLink
							href="/music"
							className="home-section__music"
							aria-label={t(
								"Music by $.pohhu¥",
								"Muusika – $.pohhu¥"
							)}
						>
							{t("Music", "Muusika")}{" "}
							<span aria-hidden="true">→</span>
						</IntentLink>
						<IntentLink
							href="/physical-media"
							className="home-section__collection"
						>
							{t("Media collection", "Plaadikogu")}{" "}
							<span aria-hidden="true">→</span>
						</IntentLink>
						<IntentLink
							href="/digital-art"
							className="home-section__art"
						>
							{t("Digital art", "Digikunst")}{" "}
							<span aria-hidden="true">→</span>
						</IntentLink>
					</div>
				</div>
			</section>
		</>
	);
}
