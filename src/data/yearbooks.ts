import type { Edition } from "../lib/yearbook";

// Keep dated evidence here, never a copy of the live catalogue.
// The bounds below are local calendar dates in Europe/Tallinn.
export const december: Edition = {
	year: 2026,
	status: "draft",
	from: "2026-12-07",
	through: "2026-12-18",
	intro: {
		en: "The gallery opened with two butterflies and a Windows recovery screen. Nine days later, the record shelf got its first count.",
		et: "Galerii esimesel pildil on kaks liblikat ja Windowsi taastekuva. Üheksa päeva hiljem sai plaadikogu esimest korda üle loetud."
	},
	cover: {
		id: "pink-blossoms-butterflies",
		day: "2026-12-07",
		commit: "ce52105a5ea25d72a407d10fc49a250959804a95"
	},
	// Public /api/collection-history, as returned on 18 Dec. One baseline.
	counts: {
		asOf: 1797610335222,
		points: [{ at: 1797441765088, cd: 129, vinyl: 26, mixed: 0 }]
	},
	posts: [
		"/blog/building-nigol-ee",
		"/blog/what-happens-when-you-type-nigol-ee"
	],
	milestones: [
		{
			day: "2026-12-14",
			commit: "0a218cae873076043edbaeb03657627f67bd0890",
			en: "A link can open a single butterfly, right down to the pixel.",
			et: "Ühe lingiga saab avada liblika lähivaate ja uurida iga pikslit.",
			href: "/digital-art#pink-blossoms-butterflies/butterfly"
		},
		{
			day: "2026-12-16",
			commit: "b28b4ac486a4d9c004bafe4682ba7135f39f6d09",
			en: "Site search and the record shelf now use the same filters.",
			et: "Veebiotsing ja plaadiriiul said ühised filtrid.",
			href: "/physical-media?format=vinyl#collection"
		},
		{
			day: "2026-12-18",
			commit: "bb8b51c03f0a1ba1c66732192d6440c11d2522c6",
			en: "The whole site became available in Estonian.",
			et: "Kogu veebileht sai eestikeelse versiooni.",
			href: "/et"
		},
		{
			day: "2026-12-18",
			commit: "b011e76a0387146674eeb7c5e8f11309f047fac6",
			en: "A new cover wall lets you find a record by colour.",
			et: "Uuel kaaneseinal saab plaate otsida värvi järgi.",
			href: "/physical-media?view=wall#collection"
		}
	],
	// No identity history exists for this period. Add only reviewed evidence.
	records: [],
	releases: [],
	listening: [],
	highlights: []
};

export const editions: readonly Edition[] = [december];
