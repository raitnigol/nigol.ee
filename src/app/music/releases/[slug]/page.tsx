import Image from "next/image";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { CopyLink } from "../../../../components/CopyLink";
import { JsonLd } from "../../../../components/JsonLd";
import { PohhuSpotifyPlayer } from "../../../../components/PohhuSpotifyPlayer";
import {
	physicalReleases,
	releasePath,
	type PhysicalRelease
} from "../../../../data/pohhu";
import { artworkMetadata, pageMetadata } from "../../../../lib/metadata";
import { artistPath } from "../../../../lib/catalogue";
import {
	releaseDescription,
	releaseSchema,
	releaseTitle
} from "../../../../lib/musicSchema";
import { plinthHref } from "../../../../lib/plinthLink";
import { getPublishedCollection } from "../../../../lib/publishedCollection";
import { recordPath } from "../../../../lib/recordPath";
import "../../../../styles/music-modern.css";

type Props = { params: Promise<{ slug: string }> };
async function getRelease({ params }: Props) {
	const { slug } = await params;
	const release = physicalReleases.find(r => r.slug === slug);
	if (!release) notFound();
	return release;
}
export async function generateMetadata(props: Props) {
	const release = await getRelease(props);
	return artworkMetadata(
		pageMetadata(
			releaseTitle(release),
			releaseDescription(release),
			releasePath(release)
		),
		release.coverImage,
		release.title + " cover"
	);
}

async function ShelfLinks({ release }: { release: PhysicalRelease }) {
	if (!release.recordId) return null;
	await connection();
	// Never point a release at a different pressing when its public copy is withdrawn.
	const records = await getPublishedCollection().catch(() => []);
	const copy = records.find(
		r => r.id === release.recordId && r.format === "cd"
	);
	if (!copy) return null;
	const room = plinthHref(copy);
	return (
		<div className="collective-actions">
			<a className="collective-link" href={recordPath(copy.id)}>
				View my CD →
			</a>
			<a className="collective-link" href={artistPath(copy.artist)}>
				Artist page <span className="sr-only">for {copy.artist}</span> →
			</a>
			{room && (
				<a className="collective-link" href={room}>
					Show in Plinth →
				</a>
			)}
		</div>
	);
}

export default async function ReleasePage(props: Props) {
	const release = await getRelease(props);
	const other = physicalReleases.find(r => r.slug !== release.slug);
	return (
		<article className="site-shell site-main collective music-release-page">
			<JsonLd data={releaseSchema(release)} />
			<nav className="music-subnav">
				<a href="/music#pohhu-physical-media">← Physical media</a>
				<CopyLink
					href={releasePath(release)}
					label="Copy link"
					className="collective-link"
				/>
			</nav>
			<div className="release-layout">
				<a
					href={release.coverImage}
					target="_blank"
					rel="noopener noreferrer"
					className="release-cover"
				>
					<Image
						src={release.coverImage}
						width={720}
						height={720}
						alt={release.title + " cover"}
						sizes="(min-width: 48rem) 46vw, 95vw"
						loading="eager"
					/>
					<span>
						View full-size artwork <span aria-hidden="true">→</span>
						<span className="sr-only"> (opens in a new tab)</span>
					</span>
				</a>
				<div>
					<p className="release-artists">
						{release.artists.join(", ")}
					</p>
					<h1>{release.title}</h1>
					<PohhuSpotifyPlayer
						title={release.title}
						url={release.spotifyUrl}
						compact
					/>
					<dl className="collective-specs">
						<div>
							<dt>Released</dt>
							<dd>{release.releaseYear}</dd>
						</div>
						<div>
							<dt>Format</dt>
							<dd>{release.format}</dd>
						</div>
						<div>
							<dt>Press run</dt>
							<dd>{release.pressRun}</dd>
						</div>
						{release.producer && (
							<div>
								<dt>Producer</dt>
								<dd>{release.producer}</dd>
							</div>
						)}
						<div>
							<dt>Physical release funding</dt>
							<dd>$.pohhu¥ × 963 Records</dd>
						</div>
					</dl>
					<ShelfLinks release={release} />
				</div>
			</div>
			{other && (
				<a className="music-next" href={releasePath(other)}>
					<Image
						src={other.coverImage}
						alt=""
						width={64}
						height={64}
					/>
					<span>
						<small>
							{other.artists.join(", ")} · {other.releaseYear} ·{" "}
							{other.pressRun}
						</small>
						<strong>{other.title} →</strong>
					</span>
				</a>
			)}
		</article>
	);
}
