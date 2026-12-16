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

type Props = { params: Promise<{ artist: string }> };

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

export async function generateMetadata({ params }: Props) {
	const [first] = await getArtist((await params).artist);
	const { artist } = first;
	return artworkMetadata(
		pageMetadata(
			artist + " · Media collection",
			"Records by " + artist + " on Rait Nigol’s shelves.",
			artistPath(artist)
		),
		first.image,
		artist + " — " + first.title
	);
}

export default async function ArtistPage({ params }: Props) {
	const records = await getArtist((await params).artist);
	const { artist } = records[0];
	const counts = Object.entries(formatNames)
		.map(([format, name]) => {
			const count = records.filter(r => r.format === format).length;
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
			<JsonLd data={artistSchema(artist, records)} />
			<PlinthHost />
			<Link prefetch={false} className="rr-back" href="/records/artists">
				← All artists
			</Link>
			<h1 className="rr-heading">{artist}</h1>
			<div className="rr-results">
				<p>{counts.join(" · ")}</p>
				<CopyLink
					className="rr-link-button"
					href={artistPath(artist)}
					label="Copy artist link"
				/>
				<a
					href="/physical-media#collection"
					className="rr-link-button rr-lucky"
				>
					Browse shelves →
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
							<a className="rr-record" href={recordPath(r.id)}>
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
										{formatNames[r.format]}
									</span>
									{r.year}
								</span>
								<strong>{r.title}</strong>
								{r.catalogNumber && (
									<span className="rr-credit">
										{r.catalogNumber}
									</span>
								)}
							</a>
							{release && (
								<a
									className="rr-link-button"
									href={releasePath(release)}
								>
									Release credits
									<span className="rr-sr">
										{" "}
										for {r.title}
									</span>
									<span aria-hidden="true">→</span>
								</a>
							)}
							{versions.length > 1 && (
								<a
									className="rr-link-button"
									href={recordPath(r.id) + "#editions"}
								>
									Compare {versions.length} editions →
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
