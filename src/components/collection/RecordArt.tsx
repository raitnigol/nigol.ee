"use client";

import { translator } from "../../lib/i18n";
import { useLocale } from "../useLocale";
import Image, { getImageProps } from "next/image";
import { useCallback } from "react";
import type { ShelfRecord } from "../../lib/shelfRecord";

export { formatNames } from "../../lib/recordPath";
const fallbackArt = "/images/physical-media/covers/placeholder.jpg";

const coverSlots = {
	wall: {
		width: 128,
		sizes: "(max-width: 36rem) 25vw, (max-width: 52rem) 16vw, (max-width: 70rem) 12vw, min(10vw, 8rem)"
	},
	grid: {
		width: 256,
		sizes: "(max-width: 44rem) 46vw, (max-width: 58rem) 30vw, (max-width: 78rem) 23vw, 16rem"
	},
	hero: {
		width: 260,
		sizes: "(max-width: 44rem) min(56vw, 13.3rem), min(25vw, 16.3rem)"
	},
	selection: { width: 96, sizes: undefined },
	list: { width: 48, sizes: undefined },
	preview: { width: 192, sizes: "(max-width: 42rem) 45vw, min(15vw, 13rem)" },
	deck: {
		width: 160,
		sizes: "(max-width: 44rem) min(28vw, 12rem), min(14vw, 12rem)"
	},
	detail: { width: 320, sizes: "(max-width: 44rem) 12rem, 20rem" }
};

// Only these public image files can outlive a catalogue entry in a shared cache.
// Owner uploads and other external images keep their original delivery policy.
function canOptimize(source: string) {
	return (
		source.startsWith("/images/physical-media/covers/") ||
		/^https:\/\/i\.scdn\.co\/image\/[a-zA-Z0-9]+$/.test(source)
	);
}

// The archive already serves resized artwork and controls how long a release's
// current front cover can be cached. Use its thumbnails directly.
const archiveCover =
	/^(https:\/\/coverartarchive\.org\/release(?:-group)?\/[a-f0-9-]{36}\/front)(?:-(250|500|1200))?$/i;

// Retry a failed thumbnail at its original URL, then use local artwork.
function recoverCover(image: HTMLImageElement, source: string) {
	if (image.hasAttribute("srcset")) {
		image.removeAttribute("srcset");
		image.src = source;
	} else if (image.getAttribute("src") !== fallbackArt) {
		image.src = fallbackArt;
	}
}

export function RecordArt({
	record,
	slot,
	priority = false
}: {
	record: Pick<ShelfRecord, "image">;
	slot: keyof typeof coverSlots;
	priority?: boolean;
}) {
	const source = record.image || fallbackArt;
	// Server-rendered images can fail before React attaches onError.
	const checkCover = useCallback(
		(image: HTMLImageElement | null) => {
			if (image?.complete && !image.naturalWidth && image.currentSrc)
				recoverCover(image, source);
		},
		[source]
	);
	const optimized = canOptimize(source);
	const { width, sizes } = coverSlots[slot];
	const archive = archiveCover.exec(source);
	const { props } = getImageProps({
		src: source,
		alt: "",
		width,
		height: width,
		unoptimized: !optimized,
		sizes,
		loading: priority ? "eager" : "lazy",
		fetchPriority: priority ? "high" : undefined
	});
	const archiveSrcSet =
		archive &&
		[250, 500, 1200]
			.filter(size => size <= Number(archive[2] || 1200))
			.map(size => `${archive[1]}-${size} ${size}w`)
			.join(", ");
	return (
		// eslint-disable-next-line @next/next/no-img-element -- Both native and Next image candidates use the same error fallback.
		<img
			key={source}
			ref={checkCover}
			{...props}
			alt=""
			sizes={archive ? sizes ?? `${width}px` : props.sizes}
			srcSet={archiveSrcSet || props.srcSet}
			onError={event => recoverCover(event.currentTarget, source)}
		/>
	);
}

export function SpotifyLink({ record }: { record: ShelfRecord }) {
	const t = translator(useLocale());
	if (!record.spotifyUrl) return null;
	return (
		<a
			className="rr-spotify-link"
			href={record.spotifyUrl}
			target="_blank"
			rel="noopener noreferrer"
		>
			<Image
				unoptimized
				src="/collection-design/spotify.svg"
				alt=""
				width={20}
				height={20}
			/>
			{t("Open in Spotify", "Ava Spotifys")}
		</a>
	);
}

export function SpotifyEmbed({ record }: { record: ShelfRecord }) {
	const t = translator(useLocale());
	if (!record.spotifyId || !record.spotifyType || !record.spotifyUrl)
		return null;
	return (
		<iframe
			className="rr-embed"
			title={t(
				`${record.title} by ${record.artist} on Spotify`,
				`${record.artist} – ${record.title} Spotifys`
			)}
			src={`https://open.spotify.com/embed/${record.spotifyType}/${record.spotifyId}?theme=0`}
			allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
			allowFullScreen
			height={152}
			width="100%"
			referrerPolicy="strict-origin-when-cross-origin"
		/>
	);
}
