import { formatName } from "../../lib/recordLabels";
import { localPath, translator, type Locale } from "../../lib/i18n";
import Link from "next/link";
import { connection } from "next/server";
import { PlinthHost, ShelfLink } from "../../components/collection/Plinth";
import { artistPath } from "../../lib/catalogue";
import { getPublishedCollection } from "../../lib/publishedCollection";
import { pageMetadata } from "../../lib/metadata";
import { editionId, recordPath } from "../../lib/recordPath";
import "../../styles/collection-modern.css";
import "../../styles/print.css";

export function metadataFor(locale: Locale) {
	const t = translator(locale);
	return pageMetadata(
		t(
			"CD and vinyl index · Rait Nigol",
			"CD-de ja vinüülplaatide register · Rait Nigol"
		),
		t(
			"An alphabetical index of the artists and releases in Rait’s physical music collection.",
			"Rait Nigoli plaadikogu artistid ja väljaanded tähestiku järjekorras."
		),
		"/records",
		locale
	);
}
export async function RecordIndex({ locale }: { locale: Locale }) {
	const t = translator(locale);
	await connection();
	const records = await getPublishedCollection();
	const unique = new Map<string, (typeof records)[number]>();
	for (const record of records) {
		if (editionId(record) === record.id && !unique.has(record.id))
			unique.set(record.id, record);
	}
	const releases = [...unique.values()].sort(
		(a, b) =>
			a.artist.localeCompare(b.artist, "en") ||
			a.title.localeCompare(b.title, "en")
	);
	return (
		<section className="rr-room site-shell rr-index-page print-records">
			<PlinthHost />
			<h1 className="rr-heading">
				{t("Record index", "Plaadiregister")}
			</h1>
			<nav
				className="rr-index"
				aria-label={t("Collection", "Plaadikogu")}
			>
				<ShelfLink />
				<Link
					prefetch={false}
					href={localPath("/records/artists", locale)}
				>
					{t("Artists A–Z", "Artistid A–Z")}
				</Link>
				<Link
					prefetch={false}
					href={localPath("/physical-media", locale)}
					className="rr-link-button"
				>
					{t("Browse the shelves", "Sirvi plaate")}
				</Link>
			</nav>
			<ul>
				{releases.map(record => (
					<li key={record.id}>
						<div className="rr-index-entry">
							<a
								href={localPath(
									artistPath(record.artist),
									locale
								)}
							>
								<strong>{record.artist}</strong>
							</a>
							<a href={localPath(recordPath(record), locale)}>
								<span>
									{record.title}
									<span className="rr-sr">
										{" "}
										{t(
											"by " + record.artist,
											"– " + record.artist
										)}
									</span>
								</span>
								<small>
									{[
										formatName(record.format, locale),
										record.year,
										record.catalogNumber,
										record.edition &&
											t(
												`${record.edition.count} copies`,
												`${record.edition.count} eksemplari`
											)
									]
										.filter(Boolean)
										.join(" · ")}
								</small>
							</a>
						</div>
						<ShelfLink record={record} />
					</li>
				))}
			</ul>
			<p className="print-origin">
				www.nigol.ee{localPath("/records", locale)} · {releases.length}{" "}
				{t(
					"releases",
					releases.length === 1 ? "väljaanne" : "väljaannet"
				)}
			</p>
		</section>
	);
}
