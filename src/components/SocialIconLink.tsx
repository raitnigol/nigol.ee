import { type Locale, translator } from "../lib/i18n";
import { ArrowUpRightIcon } from "@heroicons/react/16/solid";
import type { SocialInfo } from "../data/socials";

export function SocialIconLink({
	name,
	icon,
	url,
	locale
}: SocialInfo & { locale: Locale }) {
	const t = translator(locale);
	return (
		<a
			href={url}
			target="_blank"
			rel="noopener noreferrer"
			className={`social-icon-link social-icon-link--${icon} focus-ring`}
		>
			{icon === "linkedin" && (
				<span className="home-connect">
					{t("Connect on ", "Lisa mind ")}
				</span>
			)}
			<span>
				{name}
				{icon === "linkedin" && locale === "et" && (
					<span className="home-connect">is</span>
				)}
			</span>
			<span className="social-icon-link__image" aria-hidden="true">
				<ArrowUpRightIcon className="home-external-arrow" />
			</span>
		</a>
	);
}
