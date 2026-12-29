import { copyPosition, formatName } from "../../../../lib/recordLabels";
import { localPath, translator, type Locale } from "../../../../lib/i18n";
import Link from "next/link";
import { cache } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { CopyLink } from "../../../../components/CopyLink";
import { JsonLd } from "../../../../components/JsonLd";
import {
	PlinthHost,
	ShelfLink
} from "../../../../components/collection/Plinth";
import { RecordArt } from "../../../../components/collection/RecordArt";
import { physicalReleases, releasePath } from "../../../../data/pohhu";
import { getPublishedCollection } from "../../../../lib/publishedCollection";
import { artistPath, editions } from "../../../../lib/catalogue";
import { artworkMetadata, pageMetadata } from "../../../../lib/metadata";
import { artistSchema } from "../../../../lib/musicSchema";
import { formatNames, recordPath } from "../../../../lib/recordPath";
import "../../../../styles/collection-modern.css";

export type Props = { params: Promise<{ artist: string }> };

const getArtist = cache(async (segment: string) => {
	await connection();
	const catalogue = await getPublishedCollection();
	// Route segments may arrive percent-encoded. Match the published credit
	// exactly and use its original spelling for links and headings.
	const name =
		catalogue.find(r => encodeURIComponent(r.artist) === segment)?.artist ??
		segment;
	const results = catalogue.filter(row => row.artist === name);
	if (!results.length) notFound();
	return results.sort(
		(a, b) =>
			(a.year || "9999").localeCompare(b.year || "9999") ||
			a.title.localeCompare(b.title)
	);
});

export async function metadataFor({ params }: Props, locale: Locale) {
	const t = translator(locale);
	const [first] = await getArtist((await params).artist);
	const { artist } = first;
	return artworkMetadata(
		pageMetadata(
			artist + " · " + t("Media collection", "Plaadikogu"),
			t(
				"Records by " + artist + " on Rait Nigol’s shelves.",
				artist + " – kõik plaadid Rait Nigoli kogus."
			),
			artistPath(artist),
			locale
		),
		first.image,
		artist + " — " + first.title
	);
}

export async function ArtistPage({
	params,
	locale
}: Props & { locale: Locale }) {
	const t = translator(locale);
	const records = await getArtist((await params).artist);
	const { artist } = records[0];
	const counts = Object.entries(formatNames)
		.map(([format, name]) => {
			const count = records.filter(r => r.format === format).length;
			if (locale === "et" && count) {
				const labels = {
					vinyl: count === 1 ? "vinüülplaat" : "vinüülplaati",
					mixed: count === 1 ? "komplekt" : "komplekti",
					cd: count === 1 ? "CD" : "CD-d"
				};
				return count + " " + labels[format as keyof typeof labels];
			}
			return (
				count &&
				count +
					" " +
					(format === "vinyl"
						? "vinyl"
						: name + (count === 1 ? "" : "s"))
			);
		})
		.filter(Boolean);
	return (
		<article className="rr-room site-shell site-main rr-artists">
			<JsonLd data={artistSchema(artist, records, locale)} />
			<PlinthHost />
			<Link
				prefetch={false}
				className="rr-back"
				href={localPath("/records/artists", locale)}
			>
				{t("All artists", "Kõik artistid")}
			</Link>
			<h1 className="rr-heading">{artist}</h1>
			<div className="rr-results">
				<p>{counts.join(" · ")}</p>
				<CopyLink
					className="rr-link-button"
					href={artistPath(artist)}
					label={t("Copy artist link", "Kopeeri artisti link")}
				/>
				<a
					href={localPath("/physical-media#collection", locale)}
					className="rr-link-button rr-lucky"
				>
					{t("Browse shelves", "Sirvi plaate")}
				</a>
			</div>
			<ul className="rr-catalogue rr-grid">
				{records.map(r => {
					const versions = editions(records, r);
					const release = physicalReleases.find(
						item => item.recordId === r.id
					);
					return (
						<li key={r.copyId}>
							<a
								className="rr-record"
								href={localPath(recordPath(r), locale)}
							>
								<span className="rr-record-cover">
									<RecordArt
										record={{ image: r.image }}
										slot="grid"
									/>
								</span>
								<span className="rr-record-meta">
									<span
										className={"rr-tag rr-tag-" + r.format}
									>
										{formatName(r.format, locale)}
									</span>
									{r.year}
								</span>
								<strong>{r.title}</strong>
								{r.edition && (
									<span className="rr-credit">
										{copyPosition(r, locale)}
									</span>
								)}
								{r.catalogNumber && (
									<span className="rr-credit">
										{r.catalogNumber}
									</span>
								)}
							</a>
							{release && (
								<a
									className="rr-link-button"
									href={localPath(
										releasePath(release),
										locale
									)}
								>
									{t("Release credits", "Väljaande tegijad")}
									<span className="rr-sr">
										{" "}
										{t("for " + r.title, "– " + r.title)}
									</span>
								</a>
							)}
							{versions.length > 1 && (
								<a
									className="rr-link-button"
									href={localPath(
										recordPath(r) + "#editions",
										locale
									)}
								>
									{t(
										`Compare ${versions.length} editions`,
										`Võrdle ${versions.length} väljaannet`
									)}
								</a>
							)}
							<ShelfLink
								record={{
									title: r.title,
									artist: r.artist,
									copyId: r.copyId,
									format: r.format
								}}
								compact
							/>
						</li>
					);
				})}
			</ul>
		</article>
	);
}
