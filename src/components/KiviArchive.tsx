"use client";
import { useLocale } from "./useLocale";
import { translator } from "../lib/i18n";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useState, useSyncExternalStore } from "react";
import { CopyLink } from "./CopyLink";
import type { Photo } from "./PohhuPhotoDialog";

const PhotoDialog = dynamic(() =>
	import("./PohhuPhotoDialog").then(module => module.PohhuPhotoDialog)
);

function watch(change: () => void) {
	window.addEventListener("hashchange", change);
	return () => window.removeEventListener("hashchange", change);
}

function photoId(item: Photo) {
	return item.banner
		? "#poster"
		: "#photo-" + item.image.split("/").pop()?.split(".")[0];
}

export function KiviArchive({ items }: { items: Photo[] }) {
	const locale = useLocale();
	const t = translator(locale);
	const hash = useSyncExternalStore(
		watch,
		() => window.location.hash,
		() => ""
	);
	const index = Math.max(
		0,
		items.findIndex(item => photoId(item) === hash)
	);
	const current = items[index];
	const [open, setOpen] = useState(false);
	return (
		<div
			className="kivi-viewer"
			onKeyDown={event => {
				if (
					open ||
					event.target instanceof HTMLInputElement ||
					event.altKey ||
					event.metaKey ||
					event.ctrlKey
				)
					return;
				const direction =
					event.key === "ArrowLeft"
						? -1
						: event.key === "ArrowRight"
						? 1
						: 0;
				if (direction) {
					event.preventDefault();
					location.hash = photoId(
						items[(index + direction + items.length) % items.length]
					);
				}
			}}
		>
			<div className="kivi-viewer__stage">
				<a
					href={current.image}
					aria-haspopup="dialog"
					aria-label={t("Enlarge photograph", "Suurenda fotot")}
					onClick={event => {
						if (
							event.button ||
							event.ctrlKey ||
							event.metaKey ||
							event.shiftKey ||
							event.altKey
						)
							return;
						event.preventDefault();
						setOpen(true);
					}}
				>
					<Image
						src={current.image}
						alt={current.alt}
						fill
						sizes="(min-width: 52rem) 55vw, 94vw"
						loading="eager"
					/>
				</a>
			</div>
			<div className="kivi-viewer__info">
				<p className="music-kicker">
					$.pohhu¥ · {t("7 January 2026", "7. jaanuar 2026")}
				</p>
				<h1>Kivi Baar</h1>
				<p className="release-artists">
					{t("Tartu, Estonia", "Tartu, Eesti")}
				</p>
				<nav
					aria-label={t("Exhibition photos", "Näituse fotod")}
					className="kivi-thumbs"
				>
					{items.map(item => (
						<a
							key={item.image}
							aria-current={current === item ? "true" : undefined}
							href={photoId(item)}
						>
							<Image
								alt={item.alt}
								src={item.image}
								fill
								sizes="100px"
							/>
						</a>
					))}
				</nav>
				<p aria-live="polite" className="kivi-caption">
					<span>
						{index + 1} / {items.length}
					</span>{" "}
					{current.alt}
				</p>
				<div className="music-subnav">
					<a
						href={photoId(
							items[(index + items.length - 1) % items.length]
						)}
					>
						← {t("Previous", "Eelmine")}
					</a>
					<a href={photoId(items[(index + 1) % items.length])}>
						{t("Next", "Järgmine")} →
					</a>
				</div>
				<div className="collective-actions">
					<button
						className="collective-button"
						type="button"
						onClick={() => setOpen(true)}
					>
						{t("Enlarge", "Suurenda")}
					</button>
					<CopyLink
						key={current.image}
						className="collective-link"
						label={t("Copy photo link", "Kopeeri foto link")}
						href={"/music/kivi-baar" + photoId(current)}
					/>
				</div>
			</div>
			{open && (
				<PhotoDialog
					label={t(
						"Kivi Baar photo archive",
						"Kivi Baari fotoarhiiv"
					)}
					items={items}
					initialIndex={index}
					onClose={last => {
						setOpen(false);
						if (last !== index)
							location.hash = photoId(items[last]);
					}}
				/>
			)}
		</div>
	);
}
