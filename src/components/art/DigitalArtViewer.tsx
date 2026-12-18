"use client";
import { useLocale } from "../useLocale";
import { translator, localPath } from "../../lib/i18n";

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
	const locale = useLocale();
	const t = translator(locale);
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
			setNotice({
				message: t("Copy manually", "Kopeeri käsitsi"),
				manual: value
			});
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
		copy(url.href, t("Link copied", "Link kopeeritud"));
	}

	function copyColour(colour: string) {
		copy(colour, colour + t(" copied", " kopeeritud"));
	}

	const extension = fileName.split(".").pop()?.toUpperCase();
	const expand = view.id
		? t("View full image", "Vaata tervikpilti")
		: t("Expand", "Suurenda");
	return (
		<>
			<article className="art-work" aria-labelledby="art-title">
				<header className="art-work__heading">
					<p className="art-path">
						<span>{t("Digital art", "Digikunst")}</span> /{" "}
						<Link href={localPath("/", locale)}>Rait Nigol</Link>
					</p>
					<h1 id="art-title">{title ?? fileName}</h1>
					<p className="art-specs">
						{year && <span>{year}</span>}
						<span>
							{image.width} × {image.height} px
						</span>
						<span>{extension === "WEBP" ? "WebP" : extension}</span>
						<span>
							{Math.round(bytes / 1000)} {t("KB", "kB")}
						</span>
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
							{picking
								? t("Done picking", "Lõpeta valimine")
								: t("Pick colour", "Vali värv")}
						</button>
					</div>
				</div>

				{details && details.length > 0 && (
					<section
						className="art-views"
						aria-label={t("Artwork views", "Teose vaated")}
					>
						<h2>{t("Close-ups", "Lähivaated")}</h2>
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
									{detail.id
										? detail.label
										: t(fullView.label, "Tervik")}
								</a>
							))}
						</div>
					</section>
				)}

				<div className="art-actions">
					<a href={image.src} download={fileName}>
						<ArrowDownTrayIcon />{" "}
						{t("Download original", "Laadi originaal alla")}
					</a>
					<button type="button" onClick={copyLink}>
						<LinkIcon /> {t("Copy link", "Kopeeri link")}
					</button>
				</div>

				{palette && palette.length > 0 && (
					<section
						className="art-palette"
						aria-label={t("Colour palette", "Värvipalett")}
					>
						<div className="art-palette__header">
							<h2>{t("Palette", "Värvipalett")}</h2>
							<button
								type="button"
								onClick={() =>
									copy(
										palette.join(", "),
										t(
											"Palette copied",
											"Värvipalett kopeeritud"
										)
									)
								}
							>
								<ClipboardDocumentIcon />{" "}
								{t("Copy all", "Kopeeri kõik")}
							</button>
						</div>
						<div className="art-strip">
							{palette.map(colour => (
								<button
									type="button"
									key={colour}
									onClick={() => copyColour(colour)}
									aria-label={t("Copy ", "Kopeeri ") + colour}
									title={t("Copy ", "Kopeeri ") + colour}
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
									aria-label={t(
										"Copy manually",
										"Kopeeri käsitsi"
									)}
									readOnly
									value={notice.manual}
									onFocus={event => event.target.select()}
									ref={input => input?.select()}
								/>
								<button
									type="button"
									aria-label={t("Dismiss", "Sulge")}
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
