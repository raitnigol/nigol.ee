import { translator, type Locale } from "../lib/i18n";

export interface PhysicalRelease {
	slug: string;
	title: string;
	artists: readonly string[];
	format: "CD" | "Cassette";
	pressRun: string;
	releaseYear: number;
	spotifyUrl: string;
	coverImage: string;
	producer?: string;
	recordId?: string;
	banner?: false;
}
type FundedRelease =
	| PhysicalRelease
	| { banner: true; title: string; description: string };

export interface CertifiedArtistPlaylist {
	enabled: boolean;
	/** Spotify playlist ID for embed (open.spotify.com/playlist/{id}). */
	id: string;
	title: string;
}

export interface CertifiedArtistProfile {
	name: string;
	spotifyId: string;
	/** Local override; falls back to Spotify artist image if missing on disk. */
	profileImage: string;
	bio: string;
	playlist?: CertifiedArtistPlaylist;
}

export const pohhuFoundingCore = [
	{ name: "Nigol", aliases: ["DJ BRO"] },
	{ name: "Kevilnius", aliases: [] },
	{ name: "Gustav Müürimägi", aliases: ["Päkapikk Margus", "D.J C.J"] },
	{ name: "BENA", aliases: ["Benakanister"] },
	{ name: "Maxas Salovas", aliases: ["DJ Jack Sandhill"] },
	{ name: "Raza", aliases: ["Razzadinka", "Plue Buni$her"] },
	{ name: "Annupannu", aliases: ["Valium B4rbie"] }
];

export function musicText(locale: Locale) {
	const t = translator(locale);
	/** Inline markup: **bold** · *italic* · {{violet highlight}} */
	const pohhuManifestoBeforeCore: string[] = [
		t(
			"{{$.pohhu¥}} is a small independent creative collective from **Tartu, Estonia**, built around friends who keep making things even when there is no clear reason to expect money, attention, or permission.",
			"{{$.pohhu¥}} on väike sõltumatu loomekollektiiv **Tartust**. Oleme sõbrad, kes teevad oma asja ka siis, kui selle eest pole loota raha, tähelepanu ega kellegi heakskiitu."
		),
		t(
			"Nigol started {{$.pohhu¥}} in late 2022. It was just him at first, making tracks, burning discs and putting together covers. Kevilnius joined in 2023.",
			"Nigol pani kollektiivile {{$.pohhu¥}} aluse 2022. aasta lõpus. Algul tegutses ta üksi, tegi lugusid, kõrvetas plaate ja kujundas plaadiümbriseid. 2023. aastal liitus Kevilnius."
		),
		t(
			"We still work on a *fuck around and find out* basis. If a friend makes a tape we want on our shelf, we’ll help put it out. We want the people making the music to keep control of it.",
			"Meie põhimõte on endiselt *fuck around and find out*. Kui mõni sõber teeb mixtape’i, mida tahaksime ka oma riiulile, aitame selle välja anda. Tahame, et muusika üle otsustaksid selle tegijad ise."
		),
		t(
			"By the end of 2024, Kevilnius had become a core member as Dimensional Records Estonia OÜ took shape. It’s one of the labels under {{$.pohhu¥}}, alongside ’59 Records Mõisavahe.",
			"2024. aasta lõpuks, kui loodi Dimensional Records Estonia OÜ, oli Kevilniusest saanud üks kollektiivi põhiliikmeid. Nii Dimensional Records Estonia kui ka ’59 Records Mõisavahe on {{$.pohhu¥}} plaadifirmad."
		)
	];

	const pohhuFoundingCoreIntro = t("The early lineup", "Algkoosseis");

	const pohhuManifestoAfterCore: string[] = [
		t(
			"jo$er (Andri J. Hook) joined us on 11 July 2025. As of 2026, Benakanister and Annupannu have left the collective.",
			"11. juulil 2025 liitus meiega jo$er (Andri J. Hook). 2026. aasta seisuga on Benakanister ja Annupannu kollektiivist lahkunud."
		)
	];

	const pohhuPhysicalMediaDivider = t("Physical media", "Helikandjad");
	const pohhuLineupDivider = t("Lineup", "Koosseis");
	const pohhuFundedReleasesSubsectionTitle = "{{$.pohhu¥}} × 963 Records";
	const pohhuExhibitionsEventsDivider = t(
		"Exhibitions & events",
		"Näitused ja üritused"
	);
	const pohhuMerchDivider = t("Merch", "Fännikaup");

	const pohhuFundedReleasesIntro: string[] = [
		t(
			"The CD edition of *12 LIITRIT* by Benakanister and mehkel was the first release we helped fund. Then we helped SKIZØ and Benakanister put the *PÄRNU–TARTU* mixtape on cassette.",
			"Esimene väljaanne, mille ilmumist aitasime rahastada, oli Benakanistri ja mehkeli *12 LIITRIT* CD-l. Seejärel aitasime SKIZØ-l ja Benakanistril anda kassetil välja mixtape’i *PÄRNU–TARTU*."
		)
	];

	const pohhuFundingModel: string[] = [
		t(
			"We cover the cost of a release up front and ask to get that much back. The artists keep the proceeds after costs. We joke about a 10/90 split, but if anyone wants to put something towards the next run, that’s up to them.",
			"Maksame väljaandmise kulud ette ja küsime tagasi ainult selle summa. Pärast kulude katmist jääb kogu tulu artistidele. Teeme nalja, et jagame tulu 10/90, aga kui keegi tahab järgmisse tiraaži panustada, on see tema enda otsustada."
		)
	];

	return {
		pohhuManifestoBeforeCore,
		pohhuFoundingCoreIntro,
		pohhuManifestoAfterCore,
		pohhuPhysicalMediaDivider,
		pohhuLineupDivider,
		pohhuFundedReleasesSubsectionTitle,
		pohhuExhibitionsEventsDivider,
		pohhuMerchDivider,
		pohhuFundedReleasesIntro,
		pohhuFundingModel
	};
}

export interface MerchGalleryImage {
	image: string;
	alt: string;
	/** Wide hero — spans full row on md+ */
	banner?: boolean;
	title?: string;
}

export interface MerchProductDetail {
	label: string;
	value: string;
}

/** Shirts / merch — photos live in `public/images/pohhu/merch/` (see README there). */
export function kevilniusMerchFor(locale: Locale) {
	const t = translator(locale);
	return {
		vendor: "Kevilnius",
		title: "Artifact_01 // Project_Panther.exe",
		/** Current sale price */
		price: "30",
		/** Original / compare-at price (shown struck through) */
		compareAtPrice: "50",
		currency: "€",
		details: [
			{
				label: t("Blank", "Särgi mudel"),
				value: "Stanley/Stella Blaster 2.0"
			},
			{
				label: t("Fabric", "Kangas"),
				value: t("200 GSM · 100% cotton", "200 g/m² · 100% puuvill")
			},
			{
				label: t("Fit", "Lõige"),
				value: t(
					"Heavyweight oversized boxy",
					"Paksust kangast, avar ja sirge"
				)
			},
			{ label: "Swag", value: t("Infinite", "Lõputu") }
		] as MerchProductDetail[],
		description: [
			t(
				"The box logo on Kevilnius’ first shirt comes from the cover of his single *watermelon lemonberry*. It’s a limited run.",
				"Kevilniuse esimese T-särgi kandiline logo on pärit tema singli *watermelon lemonberry* kaanepildilt. Särke on piiratud koguses."
			),
			t(
				"Oliver doesn’t come with the shirt.",
				"Oliveri särgiga kaasa ei saa."
			)
		],
		orderFormUrl: "https://forms.gle/v5saqsBvRHETZmMz9",
		orderFormLabel: t("Order the shirt", "Telli särk"),
		instagramUrl: "https://www.instagram.com/kevilnius/",
		instagramLabel: t("Message on Instagram", "Kirjuta Instagramis"),
		modelCredit: {
			name: "Oliver Ode",
			instagramHandle: "odenaator",
			instagramUrl: "https://www.instagram.com/odenaator/"
		},
		gallery: [
			{
				image: "/images/pohhu/merch/oll_smoking.jpg",
				alt: t(
					"Oliver Ode sitting against a graffiti wall in the Artifact_01 shirt",
					"Oliver Ode istub grafitiga kaetud seina ääres, seljas Artifact_01 särk"
				)
			},
			{
				image: "/images/pohhu/merch/oll_h6lmadlahti.jpg",
				alt: t(
					"Oliver Ode holding his jacket open to show the box logo",
					"Oliver Ode hoiab jopet lahti, et särgi logo oleks näha"
				)
			},
			{
				image: "/images/pohhu/merch/oll_next_to_wall.jpg",
				alt: t(
					"Oliver Ode with one arm raised beside green graffiti, wearing the box-logo shirt",
					"Oliver Ode seisab rohelise grafiti kõrval, käsi üleval ja logoga särk seljas"
				)
			},
			{
				image: "/images/pohhu/merch/oll_liputaja.jpg",
				alt: t(
					"Oliver Ode holding the sides of the shirt to show the print",
					"Oliver Ode hoiab särki külgedelt laiali, et näidata trükist"
				)
			}
		] as MerchGalleryImage[]
	};
}

export function aleksandriPubFor(locale: Locale) {
	const t = translator(locale);
	return {
		title: "Aleksandri 15",
		subtitle: "Alexandri Pubi",
		body: t(
			"The pub was Gustav Müürimägi’s apartment in central Tartu. Gustav threw the parties and the rest of us kept turning up.",
			"Pubi oli tegelikult Gustav Müürimäe korter Tartu kesklinnas. Gustav korraldas pidusid ja meie muudkui käisime kohal."
		),
		mapUrl: "https://share.google/Er2h9c2BqqFeoqCIL",
		mapLinkLabel: t("View on map", "Vaata kaardil")
	};
}

export type KiviSocialPlatform = "facebook" | "instagram";

export interface KiviArtShowLink {
	platform: KiviSocialPlatform;
	href: string;
	/** Accessible name / tooltip */
	label: string;
	/** Short label shown under the icon */
	caption: string;
}

export interface KiviArtShowGalleryImage {
	image: string;
	alt: string;
	/** Spans both columns on md+ (use for banner.jpg). */
	banner?: boolean;
}

export function kiviArtShowFor(locale: Locale) {
	const t = translator(locale);
	return {
		title: t(
			"Kivi Baar × {{$.pohhu¥}} Art Show",
			"Kivi Baar × {{$.pohhu¥}} kunstinäitus"
		),
		paragraphs: [
			t(
				"Our show at Kivi Baar opened at 21:00 on 7 January 2026 with prints of our digital work. Most were by Kevilnius. Nigol brought two of his favourites.",
				"7. jaanuaril 2026 kell 21 avasime Kivi Baaris oma digikunsti näituse. Enamik väljatrükke oli Kevilniuse looming. Nigol tõi kaasa kaks oma lemmikut."
			),
			t(
				"Our friend Tairi handled the back-and-forth with the bar. The prints stayed up until early February. Most sold, and we gave the rest to friends and family.",
				"Baariga pidas ühendust meie sõber Tairi. Tööd jäid seintele veebruari alguseni. Suurema osa müüsime ära, ülejäänud kinkisime sõpradele ja perele."
			)
		],
		links: [
			{
				platform: "facebook",
				href: "https://www.facebook.com/events/1416542453257884",
				label: t("Art show event on Facebook", "Näitus Facebookis"),
				caption: t("Event", "Näitus")
			},
			{
				platform: "facebook",
				href: "https://www.facebook.com/baarikivi",
				label: t("Kivi Baar on Facebook", "Facebook – Kivi Baar"),
				caption: "Facebook"
			},
			{
				platform: "instagram",
				href: "https://www.instagram.com/baarikivi/",
				label: t("Kivi Baar on Instagram", "Instagram – Kivi Baar"),
				caption: "Instagram"
			}
		] as KiviArtShowLink[],
		gallery: [
			{
				image: "/images/pohhu/kivi-art-show/banner.jpg",
				alt: t(
					"Purple $.pohhu¥ poster for the 7 January art show at Kivi Baar",
					"Lilla plakat 7. jaanuaril Kivi Baaris avatud $.pohhu¥ näitusele"
				),
				banner: true
			},
			{
				image: "/images/pohhu/kivi-art-show/01.jpg",
				alt: t(
					"A $.pohhu¥ forearm tattoo beside a print at Kivi Baar",
					"$.pohhu¥ tätoveering käsivarrel Kivi Baaris eksponeeritud töö kõrval"
				)
			},
			{
				image: "/images/pohhu/kivi-art-show/02.jpg",
				alt: t(
					"A print lit purple on the wall at Kivi Baar",
					"Lillas valguses väljatrükk Kivi Baari seinal"
				)
			},
			{
				image: "/images/pohhu/kivi-art-show/03.jpg",
				alt: t(
					"A framed print on a pale brick wall at Kivi Baar",
					"Raamitud väljatrükk Kivi Baari heledal tellisseinal"
				)
			},
			{
				image: "/images/pohhu/kivi-art-show/04.jpg",
				alt: t(
					"A collage mounted on an exposed brick wall at Kivi Baar",
					"Kollaaž Kivi Baari krohvimata tellisseinal"
				)
			}
		] as KiviArtShowGalleryImage[]
	};
}

export function fundedReleasesFor(locale: Locale): FundedRelease[] {
	const t = translator(locale);
	return [
		{
			slug: "12-liitrit",
			recordId: "cd-benakanister-12-liitrit",
			producer: "mehkel",
			artists: ["Benakanister", "mehkel"],
			title: "12 LIITRIT",
			format: "CD",
			releaseYear: 2024,
			spotifyUrl: "https://open.spotify.com/album/4nAQMGAxq1RzdnYUUbtN3J",
			coverImage: "/images/pohhu/releases/12-liitrit.jpg",
			pressRun: t("100 CDs", "100 CD-d")
		},
		{
			slug: "parnu-tartu-mixtape",
			artists: ["SKIZØ", "Benakanister"],
			title: "PÄRNU–TARTU MIXTAPE",
			format: "Cassette",
			releaseYear: 2025,
			spotifyUrl: "https://open.spotify.com/track/77cu8RLW53G43WYXdFLm78",
			coverImage: "/images/pohhu/releases/parnu-tartu-mixtape.jpg",
			pressRun: t("50 cassettes + stickers", "50 kassetti + kleebised")
		},
		{
			banner: true,
			title: t(
				"PÄRNU–TARTU mixtape release show",
				"Mixtape’i PÄRNU–TARTU esitluskontsert"
			),
			description: t(
				"We covered the artists’ fees for the show through 963 Records.",
				"Maksime esitluskontserdi artistide tasud 963 Recordsi kaudu."
			)
		}
	];
}

export const physicalReleasesFor = (locale: Locale) =>
	fundedReleasesFor(locale).filter(
		(release): release is PhysicalRelease => !release.banner
	);
export const physicalReleases = physicalReleasesFor("en");
export function formatFor(release: PhysicalRelease, locale: Locale) {
	return release.format === "Cassette"
		? translator(locale)("Cassette", "Kassett")
		: release.format;
}
export const releasePath = (release: PhysicalRelease) =>
	"/music/releases/" + release.slug;

export function certifiedArtistsFor(locale: Locale): CertifiedArtistProfile[] {
	const t = translator(locale);
	return [
		{
			name: "Kevilnius",
			spotifyId: "1TP2IwbXVJvlH5acCxmPZL",
			profileImage: "/images/pohhu/artists/kevilnius.jpg",
			bio: t(
				"Kevilnius has been making music in Estonia since 2018. He puts hazy melodies over trap drums. He joined us in 2023 and makes visual art too, including the pieces he showed at Kivi Baar.",
				"Kevilnius teeb Eestis muusikat alates 2018. aastast. Ta põimib uduseid meloodiaid trap’i trummirütmidega. Meiega liitus ta 2023. aastal. Kevilnius teeb ka visuaalkunsti ja osa tema töödest sai näha Kivi Baaris."
			),
			playlist: {
				enabled: false,
				id: "1ppZiVsWl1qqWGUkg8HEcd",
				title: "Kevilnius × $.pohhu¥"
			}
		}
	];
}
export const certifiedArtists = certifiedArtistsFor("en");
