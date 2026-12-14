import { ArrowUpRightIcon } from "@heroicons/react/16/solid";
import type { SocialInfo } from "../data/socials";

export function SocialIconLink({ name, icon, url }: SocialInfo) {
	return (
		<a
			href={url}
			target="_blank"
			rel="noopener noreferrer"
			className={`social-icon-link social-icon-link--${icon} focus-ring`}
		>
			{icon === "linkedin" && (
				<span className="home-connect">Connect on </span>
			)}
			<span>{name}</span>
			<span className="social-icon-link__image" aria-hidden="true">
				<ArrowUpRightIcon className="home-external-arrow" />
			</span>
		</a>
	);
}
