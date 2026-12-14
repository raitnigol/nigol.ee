import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "./site";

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
		: path === "/"
		? {
				url: SITE_URL + "/profile.png",
				alt: "Rait Nigol, CISO & System Administrator at the Estonian Internet Foundation, with the blue Plinth record sleeve"
		  }
		: { url: DEFAULT_OG_IMAGE, alt: SITE_NAME };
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
