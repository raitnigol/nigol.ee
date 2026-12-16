import {
	physicalReleases,
	releasePath,
	type PhysicalRelease
} from "../data/pohhu";
import { artistPath } from "./catalogue";
import { profileSchema } from "./profileSchema";
import type { PublishedRecord } from "./publishedRecord";
import { recordPath } from "./recordPath";
import { SITE_URL } from "./site";

const context = "https://schema.org";
const collective = {
	"@type": "Organization",
	"@id": SITE_URL + "/music#collective",
	name: "$.pohhu¥",
	url: SITE_URL + "/music"
};
const releaseUrl = (release: PhysicalRelease) =>
	SITE_URL + releasePath(release);

export const musicSchema = {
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
		url: releaseUrl(release)
	}))
};

export function releaseTitle(release: PhysicalRelease) {
	return `${release.title} — ${release.artists.join(" & ")} (${
		release.format
	})`;
}

export function releaseDescription(release: PhysicalRelease) {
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

export function releaseSchema(release: PhysicalRelease) {
	const url = releaseUrl(release);
	return {
		"@context": context,
		"@type": "MusicRelease",
		"@id": url + "#release",
		url,
		name: release.title,
		image: SITE_URL + release.coverImage,
		description: releaseDescription(release),
		musicReleaseFormat: context + "/" + release.format + "Format",
		funder: [collective, { "@type": "Organization", name: "963 Records" }],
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
function catalogueArtists(artist: string) {
	const credit = physicalReleases.find(r => r.artists.join(", ") === artist);
	if (credit) return performers(credit);
	return [
		{
			"@type": "MusicGroup",
			"@id": SITE_URL + artistPath(artist) + "#artist",
			name: artist,
			url: SITE_URL + artistPath(artist)
		}
	];
}

export function recordSchema(record: PublishedRecord) {
	const url = SITE_URL + recordPath(record.id);
	const funded = physicalReleases.find(r => r.recordId === record.id);
	const identity = funded ? releaseUrl(funded) : url;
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
		...(record.description && { description: record.description }),
		releaseOf: {
			"@type": "MusicAlbum",
			"@id": identity + "#album",
			name: record.title,
			byArtist: catalogueArtists(record.artist)
		}
	};
}

export function artistSchema(artist: string, records: PublishedRecord[]) {
	// Multiple copies on the shelf share one published record page.
	const releases = new Map(records.map(r => [r.id, r.title]));
	return {
		"@context": context,
		"@type": "CollectionPage",
		url: SITE_URL + artistPath(artist),
		name: artist,
		about: catalogueArtists(artist),
		mainEntity: {
			"@type": "ItemList",
			itemListElement: Array.from(releases, ([id, title], index) => ({
				"@type": "ListItem",
				position: index + 1,
				name: title,
				url: SITE_URL + recordPath(id)
			}))
		}
	};
}
