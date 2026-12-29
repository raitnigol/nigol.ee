import type { PublishedRecord } from "./publishedRecord";

// The shelf is already ordered. Grouping and sorting IDs belong to the server.
export type ShelfRecord = Omit<
	PublishedRecord,
	"collectionId" | "sortOrder"
> & { coverRank?: number };

// Leave optional details out of the server component payload when unset.
// Keep actual edition data and notes local for instant search and dialogs.
export function shelfPayload(row: PublishedRecord) {
	return {
		id: row.id,
		copyId: row.copyId,
		...(row.edition && { edition: row.edition }),
		...(row.barcode && { barcode: row.barcode }),
		title: row.title,
		artist: row.artist,
		format: row.format,
		year: row.year,
		image: row.image,
		imageSource: row.imageSource,
		spotifyId: row.spotifyId,
		spotifyType: row.spotifyType,
		label: row.label,
		tracks: row.tracks,
		metadataKind: row.metadataKind,
		...(row.description && { description: row.description }),
		...(row.editionConfirmed && {
			editionConfirmed: true,
			editionDate: row.editionDate,
			country: row.country,
			catalogNumber: row.catalogNumber,
			packaging: row.packaging,
			color: row.color
		}),
		...(row.mediaCount !== null && { mediaCount: row.mediaCount }),
		...(row.featured && { featured: true }),
		...(row.grail && { grail: true }),
		...(row.references.length > 0 && { references: row.references })
	};
}
export type ShelfPayload = ReturnType<typeof shelfPayload> & {
	coverRank?: number;
};

export function unpackShelfRecord(row: ShelfPayload): ShelfRecord {
	return {
		description: "",
		editionConfirmed: false,
		editionDate: null,
		country: null,
		catalogNumber: null,
		packaging: null,
		color: null,
		mediaCount: null,
		featured: false,
		grail: false,
		references: [],
		...row,
		spotifyUrl:
			row.spotifyId && row.spotifyType
				? "https://open.spotify.com/" +
				  row.spotifyType +
				  "/" +
				  row.spotifyId
				: null
	};
}
