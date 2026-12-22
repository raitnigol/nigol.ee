import type { Locale } from "../lib/i18n";

export const poem = {
	stanzas: [
		[
			"Tell your mother you love her",
			"while her voice is still close enough to answer."
		],
		[
			"She gave you more than she had,",
			"carried you through days you were too young to understand,",
			"and looked at you",
			"with the quiet grace of someone",
			"who had already suffered,",
			"yet still chose love."
		],
		[
			"Because one day, without warning,",
			"you may search for those eyes",
			"and find only the memory of them looking back."
		],
		[
			"And when she is no longer here to hold you,",
			"may you feel her still —",
			"somewhere beyond the clouds,",
			"watching over the life",
			"she gave everything to protect."
		]
	]
};

export const firstPost = {
	path: "/blog/building-nigol-ee" as const,
	image: "/blog.png",
	title: "Building nigol.ee, one record at a time",
	author: "Rait Nigol",
	published: "2026-12-16T17:22:29Z",
	updated: "2026-12-16T17:41:44Z",
	summary:
		"Why one Lana Del Rey album gets one cover on my homepage and three entries on my shelf."
};

export const networkPost = {
	path: "/blog/what-happens-when-you-type-nigol-ee" as const,
	image: "/network.png",
	title: "What happens when you type nigol.ee into a browser?",
	author: "Rait Nigol",
	published: "2026-12-18T08:18:00Z",
	summary:
		"Why the first response has no homepage, the second has my name and a later one has my records."
};

export const cdGuidePost = {
	path: "/blog/cd-matrix-codes-guide" as const,
	image: "/collection.png",
	title: "How CDs work: a guide to matrix codes and pressings",
	author: "Rait Nigol",
	// Draft timestamp: set this to the actual publication time before release.
	published: "2026-12-22T21:30:00Z",
	summary:
		"How CDs store audio, what matrix and IFPI codes mean, and how to identify your exact CD release on Discogs."
};

export const posts = [cdGuidePost, networkPost, firstPost];

export type Post = (typeof posts)[number] & { updated?: string };

const estonian = {
	[firstPost.path]: {
		title: "Kuidas ma nigol.ee-d ehitan, üks plaat korraga",
		summary:
			"Miks on mu avalehel üks Lana Del Rey albumikaas, aga plaadiriiulil sama albumi kohta kolm kirjet?"
	},
	[networkPost.path]: {
		title: "Mis juhtub, kui kirjutad brauseri aadressiribale nigol.ee?",
		summary:
			"Miks esimeses vastuses polegi avalehte, teises on juba mu nimi ja alles hiljem jõuavad kohale plaadid?"
	},
	[cdGuidePost.path]: {
		title: "Kuidas CD töötab ja kuidas oma plaadi väljaanne kindlaks teha",
		summary:
			"Mida tähendavad CD maatriksi- ja IFPI-koodid? Kuidas eristada väljaandeid, kontrollida Discogsi kirjeid ja leida oma plaadi kohta õige info."
	}
} satisfies Record<Post["path"], Pick<Post, "title" | "summary">>;

export function postFor(post: Post, locale: Locale): Post {
	return locale === "et" ? { ...post, ...estonian[post.path] } : post;
}

const formatters = (language: string) => ({
	date: new Intl.DateTimeFormat(language, {
		timeZone: "Europe/Tallinn",
		day: "numeric",
		month: "short",
		year: "numeric"
	}),
	time: new Intl.DateTimeFormat(language, {
		timeZone: "Europe/Tallinn",
		hour: "2-digit",
		minute: "2-digit",
		timeZoneName: "short"
	})
});
const dates = { en: formatters("en-GB"), et: formatters("et-EE") };

export function postDate(iso: string, locale: Locale = "en") {
	return dates[locale].date.format(new Date(iso));
}
export function postTime(iso: string, locale: Locale = "en") {
	return dates[locale].time.format(new Date(iso));
}
