import { ArrowRightIcon, ArrowUpRightIcon } from "@heroicons/react/16/solid";
import Image from "next/image";
import type { ReactNode } from "react";

import { translator, type Locale, localPath } from "../lib/i18n";
import {
	aleksandriPubFor,
	certifiedArtistsFor,
	fundedReleasesFor,
	kiviArtShowFor,
	kevilniusMerchFor,
	musicText,
	pohhuFoundingCore,
	releasePath
} from "../data/pohhu";
import type { SpotifyArtistsMetaFile } from "../lib/spotifyArtistMeta";
import { FormattedText } from "./FormattedText";
import { ImageLightboxGallery } from "./ImageLightboxGallery";
import { MerchProductCarousel } from "./MerchProductCarousel";
import MusicChapterNav from "./MusicChapterNav";
import { MusicOpeningPhoto } from "./MusicOpeningPhoto";
import { PohhuImage } from "./PohhuImage";
import { PohhuSpotifyPlayer } from "./PohhuSpotifyPlayer";

function Paragraphs({ lines }: { lines: string[] }) {
	return lines.map(line => (
		<p key={line}>
			<FormattedText text={line} />
		</p>
	));
}

function Chapter({
	locale,
	id,
	title,
	children
}: {
	locale: Locale;
	id: string;
	title: string;
	children: ReactNode;
}) {
	return (
		<section className="collective-chapter" aria-labelledby={id}>
			<header className="collective-chapter__heading">
				<h2 id={id}>
					<FormattedText text={title} />
				</h2>
				<a
					href="#pohhu-contents"
					className="collective-back"
					aria-label={translator(locale)(
						"Back to music contents",
						"Tagasi sisukorda"
					)}
				>
					↑
				</a>
			</header>
			{children}
		</section>
	);
}

type ChapterProps = { locale: Locale; copy: ReturnType<typeof musicText> };
function Manifesto({ locale, copy }: ChapterProps) {
	const t = translator(locale);
	const aleksandriPub = aleksandriPubFor(locale);
	return (
		<Chapter
			locale={locale}
			id="pohhu-manifesto"
			title={t("Manifesto", "Manifest")}
		>
			<div className="collective-history">
				<div>
					<div className="collective-prose">
						<Paragraphs
							lines={copy.pohhuManifestoBeforeCore.slice(1)}
						/>
						<Paragraphs lines={copy.pohhuManifestoAfterCore} />
					</div>
					<aside
						id="pohhu-aleksandri-pub"
						aria-labelledby="aleksandri-title"
						className="collective-address"
					>
						<h3 id="aleksandri-title">{aleksandriPub.title}</h3>
						<p className="collective-meta">
							{aleksandriPub.subtitle}
						</p>
						<div className="collective-prose">
							<p>
								<FormattedText text={aleksandriPub.body} />
							</p>
						</div>
						<a
							className="collective-link"
							href={aleksandriPub.mapUrl}
						>
							{aleksandriPub.mapLinkLabel}
						</a>
					</aside>
				</div>
				<aside
					className="collective-credits"
					aria-labelledby="early-lineup-heading"
				>
					<h3 id="early-lineup-heading">
						{copy.pohhuFoundingCoreIntro}
					</h3>
					<ul className="collective-members">
						{pohhuFoundingCore.map(({ name, aliases }) => (
							<li key={name}>
								<strong>{name}</strong>
								{aliases.length > 0 && (
									<span>{aliases.join(" / ")}</span>
								)}
							</li>
						))}
					</ul>
				</aside>
			</div>
		</Chapter>
	);
}

function PhysicalReleases({ locale, copy }: ChapterProps) {
	const t = translator(locale);
	const fundedReleases = fundedReleasesFor(locale);
	return (
		<Chapter
			locale={locale}
			id="pohhu-physical-media"
			title={copy.pohhuPhysicalMediaDivider}
		>
			<div className="collective-discography">
				<div className="collective-prose">
					<Paragraphs lines={copy.pohhuFundedReleasesIntro} />
					<Paragraphs lines={copy.pohhuFundingModel} />
				</div>
				<div>
					<h3 id="pohhu-963-records" className="collective-subhead">
						<FormattedText
							text={copy.pohhuFundedReleasesSubsectionTitle}
						/>
					</h3>
					<ul className="collective-releases">
						{fundedReleases.map(release =>
							release.banner ? (
								<li
									key={release.title}
									className="collective-release-note"
								>
									<h4>{release.title}</h4>
									{release.description && (
										<p>
											<FormattedText
												text={release.description}
											/>
										</p>
									)}
								</li>
							) : (
								<li
									key={release.slug}
									className="collective-release"
								>
									<div className="collective-release__art">
										<Image
											src={release.coverImage}
											width={660}
											height={660}
											alt=""
											sizes="auto, (min-width: 80rem) 19rem, (min-width: 60rem) 24vw, (min-width: 51rem) 29vw, (min-width: 34rem) 45vw, 94vw"
										/>
									</div>
									<p className="collective-release__artists">
										{release.artists.join(", ")}
									</p>
									<h4>{release.title}</h4>
									<p className="collective-release__edition">
										<time
											dateTime={String(
												release.releaseYear
											)}
										>
											{release.releaseYear}
										</time>
										<strong>{release.pressRun}</strong>
									</p>
									<div className="collective-release__links">
										<a
											href={localPath(
												releasePath(release),
												locale
											)}
											className="music-details-link"
										>
											{t(
												"Release details",
												"Väljaande info"
											)}
											<span className="sr-only">
												{" "}
												{t(
													"for " + release.title,
													release.title
												)}
											</span>
											<ArrowRightIcon aria-hidden="true" />
										</a>
										<a
											className="collective-link"
											href={release.spotifyUrl}
											target="_blank"
											rel="noopener noreferrer"
										>
											Spotify
											<span className="sr-only">
												{" "}
												{t(
													"for " + release.title,
													release.title
												)}
											</span>
											<ArrowUpRightIcon aria-hidden="true" />
										</a>
									</div>
								</li>
							)
						)}
					</ul>
				</div>
			</div>
		</Chapter>
	);
}

function Merch({ locale, copy }: ChapterProps) {
	const t = translator(locale);
	const merch = kevilniusMerchFor(locale);
	return (
		<Chapter
			locale={locale}
			id="pohhu-merch"
			title={copy.pohhuMerchDivider}
		>
			<div id="pohhu-kevilnius-merch" className="collective-product">
				<figure>
					<MerchProductCarousel
						items={merch.gallery}
						label={t(
							"Kevilnius merch photos",
							"Kevilniuse särgi fotod"
						)}
					/>
					<figcaption>
						{t("Model", "Modell")}{" "}
						<a href={merch.modelCredit.instagramUrl}>
							{merch.modelCredit.name} · @
							{merch.modelCredit.instagramHandle}
						</a>
					</figcaption>
				</figure>
				<div>
					<p className="collective-meta">{merch.vendor}</p>
					<h3 className="collective-product__title">{merch.title}</h3>
					<p className="collective-price">
						<strong>
							<span className="sr-only">
								{t("Sale price ", "Soodushind ")}
							</span>
							{merch.price}
							{merch.currency}
						</strong>
						<s>
							<span className="sr-only">
								{t("Original price ", "Tavahind ")}
							</span>
							{merch.compareAtPrice}
							{merch.currency}
						</s>
					</p>
					<div className="collective-prose">
						<Paragraphs lines={merch.description} />
					</div>
					<div className="collective-actions">
						<a
							className="collective-button"
							href={merch.orderFormUrl}
						>
							{merch.orderFormLabel}
						</a>
						<a
							className="collective-link"
							href={merch.instagramUrl}
						>
							{merch.instagramLabel}
						</a>
					</div>
					<dl className="collective-specs">
						{merch.details.map(({ label, value }) => (
							<div key={label}>
								<dt>{label}</dt>
								<dd>{value}</dd>
							</div>
						))}
					</dl>
				</div>
			</div>
		</Chapter>
	);
}

function Exhibition({ locale, copy }: ChapterProps) {
	const t = translator(locale);
	const kiviArtShow = kiviArtShowFor(locale);
	return (
		<Chapter
			locale={locale}
			id="pohhu-exhibitions-events"
			title={copy.pohhuExhibitionsEventsDivider}
		>
			<div className="collective-exhibition">
				<div>
					<h3 id="pohhu-kivi-art-show" className="collective-subhead">
						<FormattedText text={kiviArtShow.title} />
					</h3>
					<div className="collective-prose">
						<Paragraphs lines={kiviArtShow.paragraphs} />
					</div>
					<div className="collective-event-links">
						<a
							href={localPath("/music/kivi-baar", locale)}
							className="collective-link music-details-link"
						>
							{t("Photo archive", "Fotoarhiiv")} →
						</a>
						{kiviArtShow.links.map(link => (
							<a
								className="collective-link"
								key={link.href}
								href={link.href}
								aria-label={link.label}
							>
								{link.caption}
							</a>
						))}
					</div>
				</div>
				<ImageLightboxGallery
					items={kiviArtShow.gallery}
					dialogLabel={t(
						"Kivi Baar art show gallery",
						"Kivi Baari kunstinäituse galerii"
					)}
				/>
			</div>
		</Chapter>
	);
}

function Lineup({
	artistMeta,
	locale,
	copy
}: ChapterProps & { artistMeta: SpotifyArtistsMetaFile }) {
	const t = translator(locale);
	const certifiedArtists = certifiedArtistsFor(locale);
	return (
		<Chapter
			locale={locale}
			id="pohhu-lineup"
			title={copy.pohhuLineupDivider}
		>
			{certifiedArtists.map(profile => {
				const artist = artistMeta.artists[profile.spotifyId];
				const name = artist?.name || profile.name;
				const url =
					artist?.spotifyUrl ??
					`https://open.spotify.com/artist/${profile.spotifyId}`;
				return (
					<article
						key={profile.spotifyId}
						className="collective-artist"
					>
						<PohhuImage
							src={profile.profileImage}
							fallback={artist?.imageUrl}
							alt={name}
							sizes="auto, (min-width: 60rem) 16rem, (min-width: 40rem) 30vw, 66vw"
							className="collective-artist__portrait"
						/>
						<div>
							<h3 className="collective-subhead">{name}</h3>
							{artist?.genres.length > 0 && (
								<p className="collective-meta">
									{artist.genres.slice(0, 3).join(", ")}
								</p>
							)}
							<div className="collective-prose">
								<p>{profile.bio}</p>
							</div>
							<a className="collective-link" href={url}>
								{t(
									`Listen to ${name} on Spotify`,
									name === "Kevilnius"
										? "Kuula Kevilniuse muusikat Spotifys"
										: `Kuula Spotifys – ${name}`
								)}
							</a>
							{profile.playlist?.enabled && (
								<PohhuSpotifyPlayer
									title={profile.playlist.title}
									url={
										"https://open.spotify.com/playlist/" +
										profile.playlist.id
									}
								/>
							)}
						</div>
					</article>
				);
			})}
		</Chapter>
	);
}

export default function PohhuSection({
	artistMeta,
	locale = "en"
}: {
	artistMeta: SpotifyArtistsMetaFile;
	locale?: Locale;
}) {
	const copy = musicText(locale);
	const t = translator(locale);
	return (
		<article className="collective" aria-labelledby="pohhu-heading">
			<header className="collective-intro">
				<div className="collective-intro__copy">
					<h1 id="pohhu-heading" className="pohhu-wordmark">
						$.pohhu¥
					</h1>
					<p className="collective-motto">
						{t("will take over the world", "vallutab maailma")}
					</p>
					<p className="collective-lede">
						<FormattedText
							text={copy.pohhuManifestoBeforeCore[0]}
						/>
					</p>
				</div>
				<figure className="collective-opening-photo">
					<div>
						<MusicOpeningPhoto locale={locale} />
					</div>
					<figcaption>
						<a href={localPath("/music/kivi-baar", locale)}>
							Kivi Baar, Tartu
						</a>
						<time dateTime="2026-01-07">
							{t("7 January 2026", "7. jaanuar 2026")}
						</time>
					</figcaption>
				</figure>
			</header>
			<div className="collective-layout">
				<MusicChapterNav />
				<div className="collective-chapters">
					<Manifesto locale={locale} copy={copy} />
					<PhysicalReleases locale={locale} copy={copy} />
					<Merch locale={locale} copy={copy} />
					<Exhibition locale={locale} copy={copy} />
					<Lineup
						locale={locale}
						copy={copy}
						artistMeta={artistMeta}
					/>
				</div>
			</div>
		</article>
	);
}
