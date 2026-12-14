export type SocialIcon =
	| "github"
	| "facebook"
	| "spotify"
	| "reddit"
	| "steam"
	| "linkedin"
	| "youtube"
	| "vinted";

export interface SocialInfo {
	name: string;
	icon: SocialIcon;
	url: string;
}

export const socialPlatformIcons = {
	facebook: "/images/logos/facebook.png",
	instagram: "/images/logos/instagram.svg"
} as const;

export const socials: SocialInfo[] = [
	{
		name: "LinkedIn",
		icon: "linkedin",
		url: "https://www.linkedin.com/in/raitnigol/"
	},
	{
		name: "GitHub",
		icon: "github",
		url: "https://github.com/raitnigol"
	},
	{
		name: "Spotify",
		icon: "spotify",
		url: "https://open.spotify.com/user/1190538422"
	},
	{
		name: "YouTube",
		icon: "youtube",
		url: "https://www.youtube.com/@Nigol/featured"
	},
	{
		name: "Steam",
		icon: "steam",
		url: "https://steamcommunity.com/id/nigol_"
	},
	{
		name: "Reddit",
		icon: "reddit",
		url: "https://www.reddit.com/user/xdNigol/"
	},
	{
		name: "Facebook",
		icon: "facebook",
		url: "https://facebook.com/rait.nigol"
	},
	{
		name: "Vinted",
		icon: "vinted",
		url: "https://www.vinted.ee/member/3166747663"
	}
];
