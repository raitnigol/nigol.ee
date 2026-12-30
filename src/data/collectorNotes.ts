import type { Locale } from "../lib/i18n";
import type { PublishedRecord } from "../lib/publishedRecord";

// Only intentionally public, hand-edited entries belong here. Match a specific
// copy even when the owner has several copies of the same Discogs pressing.
type LocalText = Record<Locale, string>;
type Entry = {
	recordId: string;
	note: LocalText;
	story?: { href: string; label: LocalText };
	photos?: {
		src: `/images/physical-media/photos/${string}`;
		alt: LocalText;
	}[];
};
const oceanStory = {
	href: "/blog/building-nigol-ee",
	label: {
		en: "How I built the shelf",
		et: "Kuidas ma plaadiriiuli ehitasin"
	}
};
const entries = new Map<string, Entry>([
	[
		"3de349ec-3c1f-577d-93b2-262d7cc5a0bc",
		{
			recordId:
				"vinyl-lana-del-rey-did-you-know-that-theres-a-tunnel-under-ocean-blvd",
			note: {
				en: "I tell my two Ocean Blvd pressings apart by the small print on the sleeve. This one is 5553396. The black gatefold is 4859191.",
				et: "Oma kahel „Ocean Blvd“ vinüülil teen vahet ümbrisele trükitud numbri järgi. Sellel siin on 5553396, lahtivolditava ümbrisega mustal plaadil 4859191."
			},
			story: oceanStory
		}
	],
	[
		"20bfefef-5965-59f7-a406-9f413efe6b2a",
		{
			recordId:
				"cd-lana-del-rey-did-you-know-that-theres-a-tunnel-under-ocean-blvd",
			note: {
				en: "This CD and my two vinyl editions of Ocean Blvd take up three spots on the shelf. When I built the homepage, I made sure the album could only appear once.",
				et: "See CD ja mu kaks „Ocean Blvd“ vinüüli võtavad riiulil kolm kohta. Avalehe tegin nii, et sama albumit näeb seal korraga vaid ühe korra."
			},
			story: oceanStory
		}
	],
	[
		"90a6dcd0-5a3e-5c65-9ca0-f91eaf2dee2e",
		{
			recordId: "cd-benakanister-12-liitrit",
			note: {
				en: "This was the first physical release we helped fund with $.pohhu¥. In 2024 we teamed up with 963 Records for a run of 100 CDs.",
				et: "See oli esimene plaat, mille väljaandmist me $.pohhu¥-ga rahastasime. Koos 963 Recordsiga andsime 2024. aastal välja 100 CD-d."
			}
		}
	]
]);

export function collectorNote(row: PublishedRecord, locale: Locale) {
	const entry = entries.get(row.copyId);
	if (!entry || entry.recordId !== row.id) return;
	return {
		number: row.edition?.number,
		note: entry.note[locale],
		story: entry.story && {
			href: entry.story.href,
			label: entry.story.label[locale]
		},
		photos: entry.photos?.map(photo => ({
			src: photo.src,
			alt: photo.alt[locale]
		}))
	};
}
