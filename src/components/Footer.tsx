import { CodeBracketIcon } from "@heroicons/react/20/solid";
import Image from "next/image";
import freePalestine from "../../public/images/badges/free-palestine.gif";
import slavaUkraini from "../../public/images/badges/slava-ukraini.gif";
import { IntentLink } from "./IntentLink";

const SITE_SOURCE_URL = "https://github.com/raitnigol/nigol.ee";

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
						Source code
					</a>
					<BuildBadge />
				</span>
			</p>

			<div className="site-footer__badges">
				<div className="site-footer__pair">
					<Image
						unoptimized
						src={freePalestine}
						alt="Free Palestine"
						width={88}
						height={31}
						className="site-footer__badge"
						decoding="async"
					/>
					<Image
						unoptimized
						src={slavaUkraini}
						alt="Slava Ukraini"
						width={88}
						height={31}
						className="site-footer__badge"
						decoding="async"
					/>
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
