"use client";

import { IntentLink } from "./IntentLink";
import { ClockIcon, PauseIcon, PlayIcon } from "@heroicons/react/24/solid";
import Image from "next/image";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { observe } from "react-intersection-observer";

import type { PlaybackState } from "./SpotifyPlayback";
import type { ShelfRecord } from "../lib/matchOwnedRecords";
import { plinthHref } from "../lib/plinthLink";
import { formatName } from "../lib/recordLabels";
import { translator } from "../lib/i18n";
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
			<span className="spotify-terminal__copy" key={copy.copyId}>
				<IntentLink
					href={copyHref(copy.copyId)}
					className="home__link home__link--pro focus-ring"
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
						className="spotify-terminal__find focus-ring"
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

function SpotifyTerminal({ nowPlaying }: { nowPlaying?: PlaybackState }) {
	const {
		data,
		failed,
		isLoading = true,
		playedAgo,
		progressMs = 0
	} = nowPlaying ?? {};
	const t = translator(useLocale());
	const track = data?.track;

	if (isLoading) {
		return (
			<div className="spotify-terminal" aria-busy="true">
				<div
					className="spotify-terminal__art spotify-terminal__skeleton"
					aria-hidden
				/>
				<div className="spotify-terminal__meta" aria-hidden>
					<span className="spotify-terminal__skeleton" />
					<span className="spotify-terminal__skeleton" />
					<span className="spotify-terminal__skeleton" />
				</div>
				<span className="sr-only">
					{t("Loading Spotify…", "Laadin Spotify andmeid…")}
				</span>
			</div>
		);
	}
	if (!track) {
		return (
			<p className="spotify-terminal__notice">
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
		);
	}

	const copies = data.shelfRecords;
	const singleCopy = copies?.length === 1 ? copies[0] : undefined;
	const { isPlayingNow, isPaused } = data;
	const duration = track.duration_ms;
	const elapsed = Math.max(0, Math.min(progressMs, duration));
	const StatusIcon = isPlayingNow
		? isPaused
			? PauseIcon
			: PlayIcon
		: ClockIcon;

	return (
		<div className="spotify-terminal">
			<Image
				src={getAlbumArtUrl(track)}
				alt=""
				width={128}
				height={128}
				className="spotify-terminal__art"
			/>
			<div className="spotify-terminal__meta">
				<div
					className="spotify-terminal__status"
					data-playing={(isPlayingNow && !isPaused) || undefined}
				>
					<StatusIcon aria-hidden="true" />
					{isPlayingNow
						? isPaused
							? t("Paused", "Pausil")
							: t("Now playing", "Praegu mängib")
						: t("Last played", "Viimati kuulatud")}
					{!isPlayingNow && playedAgo && ` · ${playedAgo}`}
				</div>
				<a
					className="spotify-terminal__track home__link--pro focus-ring"
					href={track.external_urls.spotify}
				>
					{track.name}
				</a>
				<div>{track.artists.map(artist => artist.name).join(", ")}</div>
				<div className="spotify-terminal__album">
					<span className="sr-only">Album: </span>
					{singleCopy ? (
						<IntentLink
							className="home__link--pro focus-ring"
							href={copyHref(singleCopy.copyId)}
						>
							{track.album.name}
						</IntentLink>
					) : (
						track.album.name
					)}
				</div>
			</div>
			{isPlayingNow && duration > 0 && (
				<div className="spotify-terminal__time">
					{formatDuration(elapsed)}
					<progress
						aria-label={t("Track progress", "Loo edenemine")}
						max={duration}
						value={elapsed}
					/>
					{formatDuration(duration)}
				</div>
			)}
			<div className="spotify-terminal__shelf">
				{copies?.length ? (
					<>
						<span>{t("Collection", "Plaadikogu")}</span>
						<ShelfMatches copies={copies} />
					</>
				) : copies ? (
					t("Not on my shelf", "Minu riiulil pole")
				) : (
					t("Shelf unavailable", "Riiuli andmed pole saadaval")
				)}
			</div>
		</div>
	);
}

export default function Spotify() {
	const rootRef = useRef<HTMLDivElement>(null);
	const { hasAppeared, isVisible } = useInViewport(rootRef);
	const loading = <SpotifyTerminal />;

	return (
		<div
			ref={rootRef}
			className="spotify-root"
			data-visible={isVisible || undefined}
		>
			{hasAppeared ? (
				<Suspense fallback={loading}>
					<SpotifyPlayback isVisible={isVisible}>
						{nowPlaying => (
							<SpotifyTerminal nowPlaying={nowPlaying} />
						)}
					</SpotifyPlayback>
				</Suspense>
			) : (
				loading
			)}
		</div>
	);
}
