import { CodeBracketIcon } from "@heroicons/react/20/solid";
import Image from "next/image";
import freePalestine from "../../public/images/badges/free-palestine.gif";
import slavaUkraini from "../../public/images/badges/slava-ukraini.gif";
import { IntentLink } from "./IntentLink";

import { GAZA_REPORT, UKRAINE_REPORT, SITE_SOURCE_URL } from "../lib/site";

function BuildBadge() {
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
			title={`Build ${sha}`}
			aria-label={`View commit @${short} on GitHub`}
		>
			<code>@{short}</code>
		</a>
	);
}

export default function Footer() {
	return (
		<footer className="site-footer" lang="en">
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
						Source code
					</a>
					<BuildBadge />
					<IntentLink
						className="site-footer__source focus-ring"
						href="/colophon"
					>
						Colophon
					</IntentLink>
				</span>
			</p>

			<div className="site-footer__badges">
				<div className="site-footer__pair">
					<a
						href={GAZA_REPORT}
						className="focus-ring"
						title="Free Palestine — UN inquiry into Israeli actions in Gaza and the 7 October attacks"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="Free Palestine — UN inquiry into Israeli actions in Gaza and the 7 October attacks (opens in a new tab)"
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
						title="Slava Ukraini — UN report on Russia’s invasion of Ukraine and its impact on civilians"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="Slava Ukraini — UN report on Russia’s invasion of Ukraine and its impact on civilians (opens in a new tab)"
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
							alt="Keep Physical Media Alive — browse the shelves"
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
							alt="Support the Open Web — read the Mozilla Manifesto"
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
