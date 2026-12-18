"use client";
import { NekoCompanion } from "./NekoCompanion";
import { useLocale } from "./useLocale";
import { translator } from "../lib/i18n";
import { CodeBracketIcon } from "@heroicons/react/20/solid";
import Image from "next/image";
import freePalestine from "../../public/images/badges/free-palestine.gif";
import slavaUkraini from "../../public/images/badges/slava-ukraini.gif";
import { IntentLink } from "./IntentLink";

import { GAZA_REPORT, UKRAINE_REPORT, SITE_SOURCE_URL } from "../lib/site";

function BuildBadge() {
	const t = translator(useLocale());
	const sha = process.env.NEXT_PUBLIC_COMMIT_SHA;
	if (!sha) return null;

	const short = sha.slice(0, 7);
	const href = `${SITE_SOURCE_URL}/commit/${sha}`;

	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			className="site-footer__source focus-ring"
			title={t(`Build ${sha}`, `Versioon ${sha}`)}
			aria-label={t(
				`View commit @${short} on GitHub`,
				`Vaata muudatust @${short} GitHubis`
			)}
		>
			<code>@{short}</code>
		</a>
	);
}

export default function Footer() {
	const t = translator(useLocale());
	const gaza = t(
		"Free Palestine — UN inquiry into Israeli actions in Gaza and the 7 October attacks",
		"Free Palestine — ÜRO uurimus Iisraeli tegevuse kohta Gazas ja 7. oktoobri rünnakute kohta"
	);
	const ukraine = t(
		"Slava Ukraini — UN report on Russia’s invasion of Ukraine and its impact on civilians",
		"Slava Ukraini — ÜRO aruanne Venemaa sissetungist Ukrainasse ja selle mõjust tsiviilelanikele"
	);
	const opens = t(" (opens in a new tab)", " (avaneb uuel vahelehel)");
	return (
		<footer className="site-footer">
			<p className="site-footer__copy">
				<span>
					© 2026 Nigol Enterprises /{" "}
					<span className="pohhu-wordmark pohhu-wordmark--inline">
						$.pohhu¥
					</span>
				</span>
				<span className="site-footer__links">
					<a
						href={SITE_SOURCE_URL}
						target="_blank"
						rel="noopener noreferrer"
						className="site-footer__source focus-ring"
					>
						<CodeBracketIcon aria-hidden="true" />
						{t("Source code", "Lähtekood")}
					</a>
					<BuildBadge />
					<IntentLink
						className="site-footer__source focus-ring"
						href="/colophon"
					>
						{t("Colophon", "Veebilehest")}
					</IntentLink>
					<NekoCompanion />
				</span>
			</p>

			<div className="site-footer__badges">
				<div className="site-footer__pair">
					<a
						href={GAZA_REPORT}
						className="focus-ring"
						title={gaza}
						target="_blank"
						rel="noopener noreferrer"
						aria-label={gaza + opens}
					>
						<Image
							unoptimized
							src={freePalestine}
							alt="Free Palestine"
							width={88}
							height={31}
							className="site-footer__badge"
							decoding="async"
						/>
					</a>
					<a
						href={UKRAINE_REPORT}
						className="focus-ring"
						title={ukraine}
						target="_blank"
						rel="noopener noreferrer"
						aria-label={ukraine + opens}
					>
						<Image
							unoptimized
							src={slavaUkraini}
							alt="Slava Ukraini"
							width={88}
							height={31}
							className="site-footer__badge"
							decoding="async"
						/>
					</a>
				</div>
				<div className="site-footer__pair">
					<IntentLink
						href="/physical-media#collection"
						className="focus-ring"
					>
						<Image
							unoptimized
							src="/images/badges/keep-physical-media-alive.svg"
							alt={t(
								"Keep Physical Media Alive — browse the shelves",
								"Keep Physical Media Alive — sirvi plaadikogu"
							)}
							width={88}
							height={31}
							className="site-footer__badge"
						/>
					</IntentLink>
					<a
						href="https://www.mozilla.org/en-US/about/manifesto/"
						target="_blank"
						rel="noopener noreferrer"
						className="focus-ring"
					>
						<Image
							unoptimized
							src="/images/badges/support-the-open-web.svg"
							alt={t(
								"Support the Open Web — read the Mozilla Manifesto",
								"Support the Open Web — loe Mozilla manifesti"
							)}
							width={88}
							height={31}
							className="site-footer__badge"
						/>
					</a>
				</div>
			</div>
		</footer>
	);
}
