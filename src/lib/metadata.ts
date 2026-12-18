import { localPath, translator, type Locale } from "./i18n";
import { formatName, recordValue } from "./recordLabels";
import { recordPath } from "./recordPath";
import type { PublishedRecord } from "./publishedRecord";
import { firstPost, networkPost, postFor } from "../data/writing";
import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "./site";

export function languageUrls(path: string) {
	const en = new URL(localPath(path, "en"), SITE_URL).href;
	return {
		en,
		et: new URL(localPath(path, "et"), SITE_URL).href,
		"x-default": en
	};
}

function sectionCard(path: string, locale: Locale) {
	const t = translator(locale);
	const card = (file: string, alt: string) => ({
		url: SITE_URL + (locale === "et" ? "/et" : "") + file,
		alt
	});
	if (path === "/")
		return {
			url: SITE_URL + t("/profile.png", "/et.png"),
			alt: t(
				"Rait Nigol, CISO and System Administrator at the Estonian Internet Foundation, beside a blue server stack",
				"Rait Nigol, Eesti Interneti Sihtasutuse infoturbejuht ja süsteemiadministraator. Paremal on sinised serverid."
			)
		};
	if (
		path === "/physical-media" ||
		path === "/records" ||
		path.startsWith("/records/")
	)
		return card(
			"/collection.png",
			t(
				"Rait Nigol’s CD and vinyl collection with a record and a compact disc",
				"Rait Nigoli plaadikogu. Vinüülplaat ja CD."
			)
		);
	if (path === "/network")
		return card(
			"/network.png",
			t(
				"One visit to nigol.ee, from DNS to the record shelf. A computer connects to a server over HTTPS.",
				"Üks käik lehele nigol.ee, DNS-ist plaadiriiulini. Arvuti loob serveriga HTTPS-ühenduse."
			)
		);
	if (path === "/music" || path.startsWith("/music/"))
		return card(
			"/music.png",
			t(
				"$.pohhu¥, Tartu, Estonia. The collective’s tattoo in front of a print at Kivi Baar.",
				"$.pohhu¥, Tartu. Kollektiivi tätoveering Kivi Baari näitusefoto ees."
			)
		);
	if (path === "/digital-art")
		return card(
			"/digital-art.png",
			t(
				"Digital art by Rait Nigol. Pink blossoms and butterflies with the artwork’s colour palette.",
				"Rait Nigoli digikunst. Roosad õied, liblikad ja teose värvipalett."
			)
		);
	const post = [firstPost, networkPost].find(p => p.path === path);
	if (post)
		return card(
			post.image,
			postFor(post, locale).title + t(" by Rait Nigol", " – Rait Nigol")
		);
	if (locale === "et")
		return { url: SITE_URL + "/et.png", alt: "Rait Nigol · nigol.ee" };
	return { url: DEFAULT_OG_IMAGE, alt: SITE_NAME };
}

export function pageMetadata(
	title: string,
	description: string,
	path: string,
	locale: Locale = "en"
): Metadata {
	const languages = languageUrls(path);
	const url = languages[locale];
	const image = sectionCard(path, locale);
	const pageTitle = path === "/" ? title : `${title} · ${SITE_NAME}`;
	return {
		title: pageTitle,
		description,
		alternates: { canonical: url, languages },
		openGraph: {
			type: "website",
			locale: locale === "et" ? "et_EE" : "en_US",
			alternateLocale: locale === "et" ? "en_US" : "et_EE",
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

export function recordMetadata(
	record: PublishedRecord,
	locale: Locale = "en"
): Metadata {
	const path = recordPath(record);
	const format = formatName(record.format, locale);
	const number = record.catalogNumber?.split(" / ")[0];
	const name = [
		locale === "et"
			? record.artist + " – " + record.title
			: record.title + " by " + record.artist,
		format,
		number ?? recordValue(record.color, locale)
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
			translator(locale)(
				") from Rait Nigol’s collection.",
				") Rait Nigoli plaadikogust."
			),
		path,
		locale
	);
	const image = {
		url: SITE_URL + localPath(path, locale) + "/share.png",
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
