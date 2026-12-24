import type { Metadata } from "next";
import { digitalArtFor } from "../../data/digitalArt";
import { artworkId } from "../../lib/artwork";
import { localPath, translator, type Locale } from "../../lib/i18n";
import { pageMetadata } from "../../lib/metadata";
import { SITE_URL } from "../../lib/site";
import { inEdition, visibleEdition, type Edition } from "../../lib/yearbook";

export function coverFor(book: Edition, locale: Locale) {
	const cover = book.cover;
	if (cover && inEdition(book, cover.day))
		return digitalArtFor(locale).find(work => artworkId(work) === cover.id);
}

export function rangeLabel(book: Edition, locale: Locale) {
	return new Intl.DateTimeFormat(locale === "et" ? "et-EE" : "en-GB", {
		timeZone: "Europe/Tallinn",
		day: "numeric",
		month: "long"
	})
		.formatRange(
			new Date(book.from + "T12:00Z"),
			new Date(book.through + "T12:00Z")
		)
		.replace(/\s*–\s*/g, "–");
}

export function yearbookMeta(book: Edition, locale: Locale): Metadata {
	if (!visibleEdition(book, process.env))
		return { robots: { index: false, follow: false } };
	const t = translator(locale);
	const path = "/" + book.year;
	const draft = book.status === "draft";
	const title = t("Yearbook " + book.year, "Aastaraamat " + book.year);
	const dates = rangeLabel(book, locale);
	const meta = pageMetadata(
		title,
		t(
			dates +
				" on nigol.ee. Rait Nigol’s record shelf, digital art and writing.",
			dates +
				" veebilehel nigol.ee. Rait Nigoli plaadiriiul, digikunst ja kirjutised."
		),
		path,
		locale
	);
	const host = process.env.VERCEL_URL;
	const origin =
		draft && host && /^[a-z0-9-]+\.vercel\.app$/.test(host)
			? "https://" + host
			: SITE_URL;
	const url = origin + localPath(path, locale);
	const image = {
		url: url + "/share.png",
		alt: title + " · " + dates,
		width: 1200,
		height: 630
	};
	return {
		...meta,
		...(draft && {
			robots: { index: false, follow: false },
			alternates: null
		}),
		openGraph: { ...meta.openGraph, url, images: [image] },
		twitter: {
			...meta.twitter,
			card: "summary_large_image",
			images: [image]
		}
	};
}
