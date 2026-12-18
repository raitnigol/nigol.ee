import Image from "next/image";
import Link from "next/link";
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

function ProjectSpotlight() {
	const room = plinthHref();
	return (
		<TerminalWindow
			id="projects"
			title="guest@nigol.ee — ssh"
			ariaLabel="Featured project"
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
								? "Step into my 3D listening room, pick a record off the shelf and put it on the turntable."
								: "I’m building a 3D listening room for my collection of vinyl and CDs. You can browse the catalogue here."}
						</p>
					</div>
				</div>
				<div className="home-project__actions">
					{room && (
						<IntentLink
							href={room}
							className="home-project__link focus-ring"
						>
							Enter Plinth in 3D <span aria-hidden="true">→</span>
						</IntentLink>
					)}
					<IntentLink
						href="/physical-media"
						className="home-project__link focus-ring"
					>
						Browse collection <span aria-hidden="true">→</span>
					</IntentLink>
				</div>
			</div>
		</TerminalWindow>
	);
}

export function HomeProfile() {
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
					Chief Information Security Officer
					<br />
					&amp; System Administrator
				</p>
				<a
					className="home-profile__employer focus-ring"
					href={EIF_URL}
					target="_blank"
					rel="noopener noreferrer"
				>
					Estonian Internet Foundation
				</a>
				<p className="home-profile__bio">
					I help run and secure the systems behind Estonia’s .ee
					domain. Outside work, I collect vinyl and CDs.
				</p>
				<nav className="home-profile__jump" aria-label="On this page">
					<a href="#work">
						Work <span aria-hidden="true">↓</span>
					</a>
					<a href="#about">
						About <span aria-hidden="true">↓</span>
					</a>
					<a href="#music">
						Music <span aria-hidden="true">↓</span>
					</a>
					<Link prefetch={false} href="/et" hrefLang="et" lang="et">
						Eesti keeles <span aria-hidden="true">→</span>
					</Link>
				</nav>
			</div>
			<nav
				className="home-profiles"
				aria-label="Social profiles"
				id="links"
			>
				{socials.map(profile => (
					<SocialIconLink key={profile.icon} {...profile} />
				))}
			</nav>
			<ProjectSpotlight />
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

export function HomeDetails() {
	return (
		<>
			<section className="home-section" id="work">
				<SectionTitle title="Work & awards" file="work" />
				<div className="home-section__copy">
					<p>
						I lead information security at the{" "}
						<strong>Estonian Internet Foundation</strong> and help
						run the .ee domain registry and its DNS infrastructure.
					</p>
					<p>
						I maintain the foundation’s information security
						management system and helped it earn{" "}
						<strong>ISO/IEC 27001:2022</strong> certification.
					</p>
					<p>
						I placed first in the IT Systems Specialist category at{" "}
						<a
							className="home-section__external"
							href={VOCO_AASTA_TEGIJA_2020_URL}
							target="_blank"
							rel="noopener noreferrer"
						>
							VOCO Aasta Tegija in 2020{" "}
							<ArrowUpRightIcon
								className="home-external-arrow"
								aria-hidden="true"
							/>
						</a>{" "}
						and second in 2021.
					</p>
					<div className="home-section__links">
						<a
							href={EE_DOMAIN_REGISTER_URL}
							target="_blank"
							rel="noopener noreferrer"
						>
							Register a .ee domain{" "}
							<ArrowUpRightIcon
								className="home-external-arrow"
								aria-hidden="true"
							/>
						</a>
						<Link
							prefetch={false}
							href="/et#work"
							hrefLang="et"
							lang="et"
						>
							Töö ja tunnustus eesti keeles{" "}
							<span aria-hidden="true">→</span>
						</Link>
					</div>
				</div>
			</section>
			<section className="home-section" id="about">
				<SectionTitle title="Beyond work" file="about" />
				<div className="home-section__copy">
					<p>
						I co-founded <strong>Tasub Jantida OÜ</strong> and have
						been a shareholder and member of its management board.
					</p>
					<p>
						Since 2016, I’ve helped people trade in gaming
						communities, handling{" "}
						<span className="home-section__volume">
							over 1,000 successful transactions
						</span>{" "}
						worth more than €50,000 in total.
					</p>
				</div>
			</section>
			<section className="home-section" id="music">
				<SectionTitle title="Music & art" file="music" />
				<div className="home-section__copy">
					<p>
						I founded{" "}
						<IntentLink href="/music" className="pohhu-wordmark">
							$.pohhu¥
						</IntentLink>
						, a creative collective from Tartu. You can listen to
						our music, browse my collection or explore my digital
						art.
					</p>
					<div className="home-section__links">
						<IntentLink
							href="/music"
							className="home-section__music"
						>
							Music <span aria-hidden="true">→</span>
						</IntentLink>
						<IntentLink
							href="/physical-media"
							className="home-section__collection"
						>
							Media collection <span aria-hidden="true">→</span>
						</IntentLink>
						<IntentLink
							href="/digital-art"
							className="home-section__art"
						>
							Digital art <span aria-hidden="true">→</span>
						</IntentLink>
					</div>
				</div>
			</section>
		</>
	);
}
