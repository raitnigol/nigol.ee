import { localPath, translator, type Locale } from "../../../lib/i18n";
import Link from "next/link";
import { connection } from "next/server";
import { getPublishedCollection } from "../../../lib/publishedCollection";
import { artistCounts, artistPath } from "../../../lib/catalogue";
import { pageMetadata } from "../../../lib/metadata";
import "../../../styles/collection-modern.css";

export function metadataFor(locale: Locale) {
	const t = translator(locale);
	return pageMetadata(
		t("Artists on my shelves", "Artistid minu plaadikogus"),
		t(
			"Browse Rait Nigol’s record collection by artist.",
			"Sirvi Rait Nigoli plaadikogu artistide kaupa."
		),
		"/records/artists",
		locale
	);
}
export async function ArtistDirectory({ locale }: { locale: Locale }) {
	const t = translator(locale);
	await connection();
	const records = await getPublishedCollection();
	const artists = artistCounts(records);
	const groups = new Map<string, typeof artists>();
	for (const entry of artists) {
		const letter = entry.artist[0].toLocaleUpperCase();
		const key = /^[0-9]$/.test(letter) ? "0–9" : letter;
		const group = groups.get(key) ?? [];
		group.push(entry);
		groups.set(key, group);
	}
	return (
		<div className="rr-room site-shell site-main rr-artists">
			<nav
				className="rr-directory-nav"
				aria-label={t("Collection", "Plaadikogu")}
			>
				<a
					className="rr-back"
					href={localPath("/physical-media#collection", locale)}
				>
					← {t("Media collection", "Plaadikogu")}
				</a>
				<Link
					prefetch={false}
					className="rr-back"
					href={localPath("/records", locale)}
				>
					{t("Record index", "Plaadiregister")} →
				</Link>
			</nav>
			<h1 className="rr-heading">{t("Artists", "Artistid")}</h1>
			<p className="rr-credit">
				{artists.length}{" "}
				{t("artists", artists.length === 1 ? "artist" : "artisti")} ·{" "}
				{records.length}{" "}
				{t("records", records.length === 1 ? "plaat" : "plaati")}
			</p>
			<nav
				className="rr-alphabet"
				aria-label={t(
					"Jump to artist initial",
					"Vali artisti nime algustäht"
				)}
			>
				{[...groups.keys()].map(key => (
					<a key={key} href={"#artists-" + key}>
						{key}
					</a>
				))}
			</nav>
			{[...groups].map(([key, rows]) => (
				<section id={"artists-" + key} className="rr-letter" key={key}>
					<h2>{key}</h2>
					<ul>
						{rows.map(({ artist, count }) => (
							<li key={artist}>
								<a href={localPath(artistPath(artist), locale)}>
									{artist} <span>{count}</span>
								</a>
							</li>
						))}
					</ul>
				</section>
			))}
		</div>
	);
}
