"use client";

import {
	ArrowDownTrayIcon,
	ArrowsPointingOutIcon,
	CheckIcon,
	ClipboardDocumentIcon,
	EyeDropperIcon,
	LinkIcon,
	XMarkIcon
} from "@heroicons/react/24/outline";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
	useEffect,
	useRef,
	useState,
	useSyncExternalStore,
	type MouseEvent
} from "react";
import type { DigitalArtwork } from "../../data/digitalArt";
import {
	artworkHash,
	fullView,
	resolveArtwork,
	viewTransform
} from "../../lib/artwork";
import { ArtColourPicker } from "./ArtColourPicker";

const DigitalArtLightbox = dynamic(() => import("./DigitalArtLightbox"), {
	ssr: false
});

function watchHash(change: () => void) {
	window.addEventListener("hashchange", change);
	return () => window.removeEventListener("hashchange", change);
}

type Work = DigitalArtwork & { bytes: number };

export function DigitalArtViewer({ works }: { works: Work[] }) {
	const hash = useSyncExternalStore(
		watchHash,
		() => window.location.hash,
		() => ""
	);
	const { index, view } = resolveArtwork(works, hash);
	const work = works[index];
	const { image, alt, title, year, details, palette, fileName, bytes } = work;
	const original = useRef<HTMLImageElement>(null);
	const pickButton = useRef<HTMLButtonElement>(null);
	const [picking, setPicking] = useState(false);
	const [notice, setNotice] = useState<{
		message: string;
		manual?: string;
	}>();
	// Null defers the lightbox bundle until first open. Afterward -1 lets
	// the lightbox finish closing and restore focus.
	const [slide, setSlide] = useState<number | null>(null);

	useEffect(() => {
		if (!notice || notice.manual) return;
		const timer = setTimeout(() => setNotice(undefined), 2000);
		return () => clearTimeout(timer);
	}, [notice]);

	async function copy(value: string, message: string) {
		try {
			await navigator.clipboard.writeText(value);
			setNotice({ message });
		} catch {
			setNotice({ message: "Copy manually", manual: value });
		}
	}

	function open(event: MouseEvent<HTMLAnchorElement>) {
		if (
			event.defaultPrevented ||
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		)
			return;
		event.preventDefault();
		setSlide(index);
	}

	function copyLink() {
		const url = new URL(window.location.pathname, window.location.origin);
		if (view.id || works.length > 1) url.hash = artworkHash(work, view);
		copy(url.href, "Link copied");
	}

	function copyColour(colour: string) {
		copy(colour, colour + " copied");
	}

	const extension = fileName.split(".").pop()?.toUpperCase();
	const expand = view.id ? "View full image" : "Expand";
	return (
		<>
			<article className="art-work" aria-labelledby="art-title">
				<header className="art-work__heading">
					<p className="art-path">
						<span>Digital art</span> /{" "}
						<Link href="/">Rait Nigol</Link>
					</p>
					<h1 id="art-title">{title ?? fileName}</h1>
					<p className="art-specs">
						{year && <span>{year}</span>}
						<span>
							{image.width} × {image.height} px
						</span>
						<span>{extension === "WEBP" ? "WebP" : extension}</span>
						<span>{Math.round(bytes / 1000)} KB</span>
					</p>
				</header>

				<div className="art-work__stage">
					<div
						className="art-window"
						style={{
							aspectRatio: image.width + " / " + image.height
						}}
					>
						<a
							className="art-full"
							href={image.src}
							onClick={open}
							aria-haspopup="dialog"
							aria-label={expand + " — " + alt}
							aria-hidden={picking || undefined}
							tabIndex={picking ? -1 : undefined}
						>
							<Image
								ref={original}
								src={image}
								alt={alt}
								unoptimized
								loading="eager"
								style={{ transform: viewTransform(view) }}
							/>
						</a>
						{picking && (
							<ArtColourPicker
								key={artworkHash(work, view)}
								image={original}
								view={view}
								copy={copyColour}
								close={() => {
									setPicking(false);
									pickButton.current?.focus({
										preventScroll: true
									});
								}}
							/>
						)}
					</div>
					<div className="art-tools">
						<a
							href={image.src}
							onClick={open}
							aria-haspopup="dialog"
						>
							<ArrowsPointingOutIcon /> {expand}
						</a>
						<button
							ref={pickButton}
							type="button"
							aria-pressed={picking}
							onClick={() => setPicking(!picking)}
						>
							<EyeDropperIcon />{" "}
							{picking ? "Done picking" : "Pick colour"}
						</button>
					</div>
				</div>

				{details && details.length > 0 && (
					<section className="art-views" aria-label="Artwork views">
						<h2>Close-ups</h2>
						<div className="art-strip">
							{[fullView, ...details].map(detail => (
								<a
									key={detail.id}
									href={artworkHash(work, detail)}
									aria-current={
										detail.id === view.id
											? "true"
											: undefined
									}
								>
									<span className="art-thumbnail">
										<Image
											src={image}
											alt=""
											unoptimized
											style={{
												transform: viewTransform(detail)
											}}
										/>
									</span>
									{detail.label}
								</a>
							))}
						</div>
					</section>
				)}

				<div className="art-actions">
					<a href={image.src} download={fileName}>
						<ArrowDownTrayIcon /> Download original
					</a>
					<button type="button" onClick={copyLink}>
						<LinkIcon /> Copy link
					</button>
				</div>

				{palette && palette.length > 0 && (
					<section
						className="art-palette"
						aria-label="Colour palette"
					>
						<div className="art-palette__header">
							<h2>Palette</h2>
							<button
								type="button"
								onClick={() =>
									copy(palette.join(", "), "Palette copied")
								}
							>
								<ClipboardDocumentIcon /> Copy all
							</button>
						</div>
						<div className="art-strip">
							{palette.map(colour => (
								<button
									type="button"
									key={colour}
									onClick={() => copyColour(colour)}
									aria-label={"Copy " + colour}
									title={"Copy " + colour}
								>
									<span style={{ backgroundColor: colour }} />
									{colour}
								</button>
							))}
						</div>
					</section>
				)}
			</article>
			<div role="status" className="art-notice">
				{notice && (
					<>
						{!notice.manual && <CheckIcon />}
						{notice.message}
						{notice.manual && (
							<>
								<input
									aria-label="Copy manually"
									readOnly
									value={notice.manual}
									onFocus={event => event.target.select()}
									ref={input => input?.select()}
								/>
								<button
									type="button"
									aria-label="Dismiss"
									onClick={() => setNotice(undefined)}
								>
									<XMarkIcon />
								</button>
							</>
						)}
					</>
				)}
			</div>
			{slide !== null && (
				<DigitalArtLightbox
					open={slide >= 0}
					index={Math.max(0, slide)}
					slides={works.map(({ image, alt, fileName }) => ({
						...image,
						alt,
						download: { url: image.src, filename: fileName }
					}))}
					close={() => setSlide(-1)}
				/>
			)}
		</>
	);
}
