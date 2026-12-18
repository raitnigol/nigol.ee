import { formatNames, recordPath } from "./recordPath";
import type { PublishedRecord } from "./publishedRecord";
import { firstPost, networkPost } from "../data/writing";
import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "./site";

const sectionCards: Record<string, { url: string; alt: string }> = {
	"/": {
		url: SITE_URL + "/profile.png",
		alt: "Rait Nigol, CISO and System Administrator at the Estonian Internet Foundation, beside a blue server stack"
	},
	[networkPost.path]: {
		url: SITE_URL + networkPost.image,
		alt: networkPost.title + " by Rait Nigol"
	},
	"/network": {
		url: SITE_URL + "/network.png",
		alt: "One visit to nigol.ee, from DNS to the record shelf. A computer connects to a server over HTTPS."
	},
	"/music": {
		url: SITE_URL + "/music.png",
		alt: "$.pohhu¥, Tartu, Estonia. The collective’s tattoo in front of a print at Kivi Baar."
	},
	[firstPost.path]: {
		url: SITE_URL + firstPost.image,
		alt: firstPost.title + " by Rait Nigol"
	},
	"/digital-art": {
		url: SITE_URL + "/digital-art.png",
		alt: "Digital art by Rait Nigol. Pink blossoms and butterflies with the artwork’s colour palette."
	}
};

export function pageMetadata(
	title: string,
	description: string,
	path: string
): Metadata {
	const url = new URL(path, SITE_URL).href;
	const collection =
		path === "/physical-media" ||
		path === "/records" ||
		path.startsWith("/records/");
	const image = collection
		? {
				url: SITE_URL + "/collection.png",
				alt: "Rait Nigol’s CD and vinyl collection with a record and a compact disc"
		  }
		: sectionCards[path] ?? { url: DEFAULT_OG_IMAGE, alt: SITE_NAME };
	const pageTitle = path === "/" ? title : `${title} · ${SITE_NAME}`;
	return {
		title: pageTitle,
		description,
		alternates: { canonical: url },
		openGraph: {
			type: "website",
			locale: "en_US",
			siteName: SITE_NAME,
			url,
			title: pageTitle,
			description,
			images: [{ ...image, width: 1200, height: 630 }]
		},
		twitter: {
			card: "summary_large_image",
			title: pageTitle,
			description,
			images: [image]
		}
	};
}

// Use the same public artwork as the page. Immutable local covers, approved
// owner uploads and remote cover sources retain their normal delivery policy.
export function artworkMetadata(
	meta: Metadata,
	src: string,
	alt: string
): Metadata {
	if (!src || src.endsWith("/placeholder.jpg")) return meta;
	let url: URL;
	try {
		url = new URL(src, SITE_URL);
	} catch {
		return meta;
	}
	if (url.protocol !== "https:" || url.username || url.password) return meta;
	const images = [{ url: url.href, alt }];
	return {
		...meta,
		openGraph: { ...meta.openGraph, images },
		twitter: { ...meta.twitter, card: "summary", images }
	};
}

export function recordMetadata(record: PublishedRecord): Metadata {
	const path = recordPath(record);
	const format = formatNames[record.format];
	const number = record.catalogNumber?.split(" / ")[0];
	const name = [
		record.title + " by " + record.artist,
		format,
		number ?? record.color
	]
		.filter(Boolean)
		.join(" · ");
	const edition = [
		format,
		record.editionDate ?? record.year,
		record.label,
		record.catalogNumber
	]
		.filter(Boolean)
		.join(" · ");
	const meta = pageMetadata(
		name,
		record.artist +
			" — " +
			record.title +
			" (" +
			edition +
			") from Rait Nigol’s collection.",
		path
	);
	const image = {
		url: SITE_URL + path + "/share.png",
		alt: name,
		width: 1200,
		height: 630
	};
	return {
		...meta,
		openGraph: { ...meta.openGraph, images: [image] },
		twitter: {
			...meta.twitter,
			card: "summary_large_image",
			images: [image]
		}
	};
}
