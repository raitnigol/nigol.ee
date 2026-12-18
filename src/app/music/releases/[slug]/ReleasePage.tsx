import { translator, type Locale, localPath } from "../../../../lib/i18n";
import Image from "next/image";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { CopyLink } from "../../../../components/CopyLink";
import { JsonLd } from "../../../../components/JsonLd";
import { PohhuSpotifyPlayer } from "../../../../components/PohhuSpotifyPlayer";
import {
	physicalReleasesFor,
	formatFor,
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

export type ReleaseProps = { params: Promise<{ slug: string }> };
async function getRelease({ params }: ReleaseProps, locale: Locale) {
	const { slug } = await params;
	const release = physicalReleasesFor(locale).find(r => r.slug === slug);
	if (!release) notFound();
	return release;
}
export async function releaseMetadata(props: ReleaseProps, locale: Locale) {
	const t = translator(locale);
	const release = await getRelease(props, locale);
	return artworkMetadata(
		pageMetadata(
			releaseTitle(release, locale),
			releaseDescription(release, locale),
			releasePath(release),
			locale
		),
		release.coverImage,
		t(
			release.title + " cover",
			"Väljaande „" + release.title + "“ kaanepilt"
		)
	);
}

async function ShelfLinks({
	release,
	locale
}: {
	release: PhysicalRelease;
	locale: Locale;
}) {
	const t = translator(locale);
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
			<a
				className="collective-link"
				href={localPath(recordPath(copy), locale)}
			>
				{t("View my CD", "Vaata minu CD-d")} →
			</a>
			<a
				className="collective-link"
				href={localPath(artistPath(copy.artist), locale)}
			>
				{t("Artist page", "Esitaja leht")}{" "}
				<span className="sr-only">
					{t("for " + copy.artist, copy.artist)}
				</span>{" "}
				→
			</a>
			{room && (
				<a className="collective-link" href={localPath(room, locale)}>
					{t("Show in Plinth", "Näita Plinthis")} →
				</a>
			)}
		</div>
	);
}

export async function ReleasePage(props: ReleaseProps & { locale: Locale }) {
	const { locale } = props;
	const t = translator(locale);
	const release = await getRelease(props, locale);
	const other = physicalReleasesFor(locale).find(
		r => r.slug !== release.slug
	);
	return (
		<article className="site-shell site-main collective music-release-page">
			<JsonLd data={releaseSchema(release, locale)} />
			<nav className="music-subnav">
				<a href={localPath("/music#pohhu-physical-media", locale)}>
					← {t("Physical media", "Helikandjad")}
				</a>
				<CopyLink
					href={releasePath(release)}
					label={t("Copy link", "Kopeeri link")}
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
						alt={t(
							release.title + " cover",
							"Väljaande „" + release.title + "“ kaanepilt"
						)}
						sizes="(min-width: 48rem) 46vw, 95vw"
						loading="eager"
					/>
					<span>
						{t(
							"View full-size artwork",
							"Vaata kaanepilti täissuuruses"
						)}{" "}
						<span aria-hidden="true">→</span>
						<span className="sr-only">
							{" "}
							{t(
								"(opens in a new tab)",
								"(avaneb uuel vahelehel)"
							)}
						</span>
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
							<dt>{t("Released", "Ilmumisaasta")}</dt>
							<dd>{release.releaseYear}</dd>
						</div>
						<div>
							<dt>{t("Format", "Formaat")}</dt>
							<dd>{formatFor(release, locale)}</dd>
						</div>
						<div>
							<dt>{t("Press run", "Tiraaž")}</dt>
							<dd>{release.pressRun}</dd>
						</div>
						{release.producer && (
							<div>
								<dt>{t("Producer", "Produtsent")}</dt>
								<dd>{release.producer}</dd>
							</div>
						)}
						<div>
							<dt>
								{t(
									"Physical release funding",
									"Helikandja rahastajad"
								)}
							</dt>
							<dd>$.pohhu¥ × 963 Records</dd>
						</div>
					</dl>
					<ShelfLinks release={release} locale={locale} />
				</div>
			</div>
			{other && (
				<a
					className="music-next"
					href={localPath(releasePath(other), locale)}
				>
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
