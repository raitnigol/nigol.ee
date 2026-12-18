import { EIF_URL, SITE_URL } from "./site";
import { type Locale, localPath, translator } from "./i18n";

export function profileText(locale: Locale) {
	const t = translator(locale);
	return {
		title: t("Chief Information Security Officer", "Infoturbejuht"),
		secondTitle: t("& System Administrator", "ja süsteemiadministraator"),
		employer: t(
			"Estonian Internet Foundation",
			"Eesti Interneti Sihtasutus"
		)
	};
}

export function profileSchemaFor(locale: Locale) {
	const profile = profileText(locale);
	return {
		"@context": "https://schema.org",
		"@type": "ProfilePage",
		url: SITE_URL + localPath("/", locale),
		inLanguage: locale,
		mainEntity: {
			"@type": "Person",
			"@id": SITE_URL + "/#rait-nigol",
			name: "Rait Nigol",
			url: SITE_URL,
			jobTitle: profile.title + " " + profile.secondTitle,
			worksFor: {
				"@type": "Organization",
				name: profile.employer,
				url: EIF_URL
			},
			sameAs: [
				"https://github.com/raitnigol",
				"https://www.linkedin.com/in/raitnigol/",
				"https://open.spotify.com/user/1190538422"
			]
		}
	} as const;
}

export const profileSchema = profileSchemaFor("en");
