import { localPath, type Locale } from "./i18n";
import { recordDescription } from "./recordLabels";
import {
	physicalReleases,
	formatFor,
	physicalReleasesFor,
	releasePath,
	type PhysicalRelease
} from "../data/pohhu";
import { artistPath } from "./catalogue";
import { profileSchema } from "./profileSchema";
import type { PublishedRecord } from "./publishedRecord";
import { recordPath } from "./recordPath";
import { SITE_URL } from "./site";

const context = "https://schema.org";
function collectiveFor(locale: Locale) {
	return {
		"@type": "Organization",
		"@id": SITE_URL + "/music#collective",
		name: "$.pohhu¥",
		url: SITE_URL + localPath("/music", locale)
	};
}
// Shared entity IDs stay stable, while the page URLs follow the reader's language.
const releaseUrl = (release: PhysicalRelease, locale: Locale = "en") =>
	SITE_URL + localPath(releasePath(release), locale);

export function musicSchemaFor(locale: Locale) {
	const collective = collectiveFor(locale);
	return {
		inLanguage: locale,
		"@context": context,
		"@type": "AboutPage",
		url: collective.url,
		mainEntity: {
			...collective,
			founder: {
				"@type": "Person",
				"@id": profileSchema.mainEntity["@id"],
				name: profileSchema.mainEntity.name
			}
		},
		mentions: physicalReleases.map(release => ({
			"@type": "MusicRelease",
			"@id": releaseUrl(release) + "#release",
			name: release.title,
			url: releaseUrl(release, locale)
		}))
	};
}
export const musicSchema = musicSchemaFor("en");

export function releaseTitle(release: PhysicalRelease, locale: Locale = "en") {
	return `${release.title} — ${release.artists.join(" & ")} (${formatFor(
		release,
		locale
	)})`;
}

export function releaseDescription(
	release: PhysicalRelease,
	locale: Locale = "en"
) {
	if (locale === "et") {
		const run =
			physicalReleasesFor(locale).find(r => r.slug === release.slug)
				?.pressRun ?? release.pressRun;
		return `${
			release.releaseYear
		}. aastal aitasid $.pohhu¥ ja 963 Records rahastada väljaannet „${
			release.title
		}“ (${release.artists.join(" ja ")}). Tiraaž oli ${run.replace(
			" + kleebised",
			" koos kleebistega"
		)}.`;
	}
	const run = release.pressRun.replace(" + ", " with ");
	const artists = release.artists.join(" and ");
	return `In ${release.releaseYear}, $.pohhu¥ and 963 Records helped fund a run of ${run} for ${release.title} by ${artists}.`;
}

function performers(release: PhysicalRelease) {
	return release.artists.map(name => ({
		"@type": "Person",
		name
	}));
}

export function releaseSchema(release: PhysicalRelease, locale: Locale = "en") {
	const url = releaseUrl(release);
	return {
		"@context": context,
		"@type": "MusicRelease",
		"@id": url + "#release",
		url: releaseUrl(release, locale),
		name: release.title,
		image: SITE_URL + release.coverImage,
		description: releaseDescription(release, locale),
		musicReleaseFormat: context + "/" + release.format + "Format",
		funder: [
			collectiveFor(locale),
			{ "@type": "Organization", name: "963 Records" }
		],
		releaseOf: {
			"@type": "MusicAlbum",
			"@id": url + "#album",
			name: release.title,
			byArtist: performers(release)
		}
	};
}

// Catalogue credits are opaque. A comma can be part of a name (Tyler, The Creator).
// Only split a credit when we have the original list of performers.
function catalogueArtists(artist: string, locale: Locale) {
	const credit = physicalReleases.find(r => r.artists.join(", ") === artist);
	if (credit) return performers(credit);
	return [
		{
			"@type": "MusicGroup",
			"@id": SITE_URL + artistPath(artist) + "#artist",
			name: artist,
			url: SITE_URL + localPath(artistPath(artist), locale)
		}
	];
}

export function recordSchema(record: PublishedRecord, locale: Locale = "en") {
	const path = recordPath(record);
	const url = SITE_URL + localPath(path, locale);
	const funded = physicalReleases.find(r => r.recordId === record.id);
	const identity = funded ? releaseUrl(funded) : SITE_URL + path;
	const format = { cd: "CDFormat", vinyl: "VinylFormat", mixed: null }[
		record.format
	];
	// A digital album year, label or track count need not describe this pressing.
	const label =
		record.editionConfirmed &&
		record.metadataKind !== "digital" &&
		record.label;
	return {
		"@context": context,
		"@type": "MusicRelease",
		"@id": identity + "#release",
		url,
		name: record.title,
		...(format && { musicReleaseFormat: context + "/" + format }),
		...(record.editionConfirmed &&
			record.catalogNumber && { catalogNumber: record.catalogNumber }),
		...(label && { recordLabel: { "@type": "Organization", name: label } }),
		...(record.description && {
			description: recordDescription(record.description, locale)
		}),
		releaseOf: {
			"@type": "MusicAlbum",
			"@id": identity + "#album",
			name: record.title,
			byArtist: catalogueArtists(record.artist, locale)
		}
	};
}

export function artistSchema(
	artist: string,
	records: PublishedRecord[],
	locale: Locale = "en"
) {
	// Multiple copies on the shelf share one published record page.
	const releases = new Map(records.map(r => [recordPath(r), r.title]));
	return {
		"@context": context,
		"@type": "CollectionPage",
		inLanguage: locale,
		url: SITE_URL + localPath(artistPath(artist), locale),
		name: artist,
		about: catalogueArtists(artist, locale),
		mainEntity: {
			"@type": "ItemList",
			itemListElement: Array.from(releases, ([path, title], index) => ({
				"@type": "ListItem",
				position: index + 1,
				name: title,
				url: SITE_URL + localPath(path, locale)
			}))
		}
	};
}
