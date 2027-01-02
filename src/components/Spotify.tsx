"use client";

import { IntentLink } from "./IntentLink";
import { ArrowUpRightIcon, ClockIcon } from "@heroicons/react/24/outline";
import Image from "next/image";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { observe } from "react-intersection-observer";

import type { PlaybackState } from "./SpotifyPlayback";
import type { ShelfRecord } from "../lib/matchOwnedRecords";
import { plinthHref } from "../lib/plinthLink";
import { formatName } from "../lib/recordLabels";
import { translator } from "../lib/i18n";
import { spotifyCommand } from "../lib/terminalCommands";
import { useLocale } from "./useLocale";

const SpotifyPlayback = lazy(() => import("./SpotifyPlayback"));

const formatDuration = (ms: number) => {
	const seconds = Math.floor((ms / 1000) % 60)
		.toString()
		.padStart(2, "0");
	const minutes = Math.floor(ms / 1000 / 60);

	return `${minutes}:${seconds}`;
};

const EMPTY_ALBUM_ART = "/images/physical-media/covers/placeholder.jpg";
function copyHref(copyId: string) {
	return `/physical-media#record=${encodeURIComponent(copyId)}`;
}

export function ShelfMatches({ copies }: { copies: ShelfRecord[] }) {
	const locale = useLocale();
	const t = translator(locale);
	return copies.map(copy => {
		const sameFormat = copies.filter(
			record => record.format === copy.format
		);
		const format = formatName(copy.format, locale);
		const index = sameFormat.indexOf(copy) + 1;
		const label =
			sameFormat.length > 1
				? t(
						`${format} (copy ${index})`,
						`${format} (${index}. eksemplar)`
				  )
				: format;
		const room = plinthHref(copy);
		const action =
			copies.length === 1
				? t("Find it on my shelf", "Näita minu riiulil")
				: t("Show in 3D", "Näita 3D-vaates");
		return (
			<span className="listening__copy" key={copy.copyId}>
				<IntentLink
					href={copyHref(copy.copyId)}
					className="listening__record focus-ring"
					aria-label={t(
						`${label} of ${copy.title} in the collection`,
						`${label} · „${copy.title}“ minu kogus`
					)}
				>
					{label}
				</IntentLink>
				{room && (
					<IntentLink
						href={room}
						className="listening__find focus-ring"
						aria-label={t(
							`${action} · ${label} of ${copy.title} in Plinth`,
							`${action} · „${copy.title}“ (${label}) Plinthis`
						)}
					>
						{action}
					</IntentLink>
				)}
			</span>
		);
	});
}

function getAlbumArtUrl(track: SpotifyApi.TrackObjectFull) {
	const images = track.album.images;
	if (!images?.length) return EMPTY_ALBUM_ART;
	return (
		images[1]?.url ??
		images[0]?.url ??
		images.at(-1)?.url ??
		EMPTY_ALBUM_ART
	);
}

function useInViewport(rootRef: RefObject<HTMLElement | null>) {
	const [isVisible, setIsVisible] = useState(false);
	const [hasAppeared, setHasAppeared] = useState(false);

	useEffect(() => {
		const element = rootRef.current;
		if (!element) return;

		let inView = false;
		const update = () => {
			const visible = inView && !document.hidden;
			setIsVisible(visible);
			if (visible) setHasAppeared(true);
		};
		const stopObserving = observe(
			element,
			visible => {
				inView = visible;
				update();
			},
			{ rootMargin: "48px" },
			true
		);

		document.addEventListener("visibilitychange", update);
		return () => {
			stopObserving();
			document.removeEventListener("visibilitychange", update);
		};
	}, [rootRef]);

	return { hasAppeared, isVisible };
}

function ListeningSection({ nowPlaying }: { nowPlaying?: PlaybackState }) {
	const t = translator(useLocale());
	const {
		data,
		playedAgo,
		failed,
		isLoading = true,
		progressMs = 0
	} = nowPlaying ?? {};
	const track = data?.track;
	const current = Boolean(track && data?.isPlayingNow);
	const playing = current && !data?.isPaused;
	const historyLabel = t("Listening history", "Kuulamisajalugu");
	const heading = !track
		? t("On Spotify", "Spotifys")
		: !current
		? t("Last played", "Viimati kuulatud")
		: playing
		? t("Now playing", "Praegu mängib")
		: t("Paused", "Pausil");

	return (
		<>
			<div className="home-section__heading">
				<h2 id="listening-heading">
					{heading}
					{playing && (
						<span className="listening__levels" aria-hidden>
							<span />
							<span />
							<span />
							<span />
						</span>
					)}
				</h2>
				<p className="home-command" aria-hidden>
					<b>$</b> {spotifyCommand}
				</p>
				{track && !current && playedAgo && (
					<time
						className="listening__when"
						dateTime={data.playedAt ?? undefined}
					>
						<ClockIcon aria-hidden />
						{playedAgo}
					</time>
				)}
				<IntentLink
					className="listening__history focus-ring"
					href="/physical-media#spotify-listening"
					aria-label={historyLabel}
				>
					<span className="listening__full">{historyLabel}</span>
					<span className="listening__short">
						{t("History", "Ajalugu")}
					</span>
					<span aria-hidden>→</span>
				</IntentLink>
			</div>
			{isLoading ? (
				<div className="listening" aria-busy="true">
					<div className="listening__placeholder" aria-hidden />
					<span className="sr-only">
						{t("Loading Spotify…", "Laadin Spotify andmeid…")}
					</span>
				</div>
			) : track ? (
				<ListeningTrack
					track={track}
					year={nowPlaying?.releaseYear}
					copies={data.shelfRecords}
					elapsed={current ? progressMs : undefined}
				/>
			) : (
				<p className="home-section__copy">
					{failed
						? t(
								"Spotify is temporarily unavailable.",
								"Spotify pole praegu saadaval."
						  )
						: t(
								"No recent Spotify activity.",
								"Pole hiljuti Spotifys muusikat kuulanud."
						  )}
				</p>
			)}
		</>
	);
}

function ListeningTrack({
	track,
	year,
	copies,
	elapsed
}: {
	track: SpotifyApi.TrackObjectFull;
	year?: string | null;
	copies?: ShelfRecord[];
	elapsed?: number;
}) {
	const t = translator(useLocale());
	const singleCopy = copies?.length === 1 ? copies[0] : undefined;
	const duration = track.duration_ms;

	return (
		<div className="listening">
			<div className="listening__sleeve">
				<Image
					src={getAlbumArtUrl(track)}
					alt=""
					width={192}
					height={192}
					className="listening__art"
				/>
			</div>
			<div className="listening__info">
				<h3 className="listening__title">{track.name}</h3>
				<p className="listening__artist">
					{track.artists.map(artist => artist.name).join(", ")}
				</p>
				<p className="listening__album">
					<span className="sr-only">Album: </span>
					{singleCopy ? (
						<IntentLink
							className="listening__record focus-ring"
							href={copyHref(singleCopy.copyId)}
						>
							{track.album.name}
						</IntentLink>
					) : (
						track.album.name
					)}
					{year && ` · ${year}`}
					{elapsed === undefined &&
						duration > 0 &&
						` · ${formatDuration(duration)}`}
				</p>
			</div>
			{elapsed !== undefined && duration > 0 && (
				<div className="listening__progress">
					{formatDuration(Math.max(0, Math.min(elapsed, duration)))}
					<progress
						aria-label={t("Track progress", "Loo edenemine")}
						max={duration}
						value={elapsed}
					/>
					{formatDuration(duration)}
				</div>
			)}
			<div className="listening__links">
				<a
					className="listening__open focus-ring"
					href={track.external_urls.spotify}
				>
					{t("Listen on Spotify", "Kuula Spotifys")}{" "}
					<ArrowUpRightIcon aria-hidden />
				</a>
				{copies?.length ? (
					<ShelfMatches copies={copies} />
				) : (
					<span className="listening__availability">
						{copies
							? t("Not on my shelf", "Minu riiulil pole")
							: t(
									"Shelf unavailable",
									"Riiuli andmed pole saadaval"
							  )}
					</span>
				)}
			</div>
		</div>
	);
}

export default function Spotify() {
	const rootRef = useRef<HTMLElement>(null);
	const { hasAppeared, isVisible } = useInViewport(rootRef);
	const loading = <ListeningSection />;

	return (
		<section
			id="spotify"
			aria-labelledby="listening-heading"
			ref={rootRef}
			className="home-section spotify-root"
			data-visible={isVisible || undefined}
		>
			{hasAppeared ? (
				<Suspense fallback={loading}>
					<SpotifyPlayback isVisible={isVisible}>
						{nowPlaying => (
							<ListeningSection nowPlaying={nowPlaying} />
						)}
					</SpotifyPlayback>
				</Suspense>
			) : (
				loading
			)}
		</section>
	);
}
