"use client";

import dynamic from "next/dynamic";
import type { RecordExtras as Extras } from "../../lib/recordExtras";
import { positionLink } from "../../lib/trackSearch";
import { rememberRecord } from "../../lib/recentRecords";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeftIcon, ArrowRightIcon } from "@heroicons/react/20/solid";
import { PlinthHost, ShelfLink } from "./Plinth";
import { physicalReleases, releasePath } from "../../data/pohhu";
import { EditionComparison } from "./EditionComparison";
import { CopyLink } from "../CopyLink";
import { artistPath } from "../../lib/catalogue";
import { recordPath } from "../../lib/recordPath";
import type { ShelfRecord } from "../../lib/shelfRecord";
import { localPath, translator } from "../../lib/i18n";
import { useLocale } from "../useLocale";
import {
	formatName,
	recordDescription,
	recordValue,
	referenceLabel
} from "../../lib/recordLabels";
import { RecordArt, SpotifyEmbed, SpotifyLink } from "./RecordArt";

const RecordExtras = dynamic(() => import("./RecordExtras"));

const artworkCredits = new Map([
	["spotify", "Spotify"],
	["discogs", "Discogs"],
	["musicbrainz", "MusicBrainz"],
	["coverartarchive", "Cover Art Archive"]
]);

export function RecordDetail({
	record,
	query,
	versions,
	position,
	total,
	onMove,
	onClose
}: {
	record: ShelfRecord;
	query?: string;
	versions: ShelfRecord[];
	position: number;
	total: number;
	onMove: (delta: -1 | 1) => void;
	onClose: () => void;
}) {
	const locale = useLocale();
	const t = translator(locale);
	const ref = useRef<HTMLDialogElement>(null);
	const canBrowse = position >= 0 && total > 1;
	useLayoutEffect(() => {
		const dialog = ref.current;
		const opener = document.activeElement;
		dialog?.showModal();
		return () => {
			dialog?.close();
			if (opener instanceof HTMLElement && opener.isConnected)
				opener.focus({ preventScroll: true });
		};
	}, []);

	useLayoutEffect(() => {
		const dialog = ref.current;
		if (!dialog) return;
		dialog.scrollTop = 0;
		if (!dialog.contains(document.activeElement))
			dialog
				.querySelector<HTMLButtonElement>(".rr-dialog-close")
				?.focus({ preventScroll: true });
	}, [record.copyId]);

	return (
		<dialog
			ref={ref}
			aria-labelledby="rr-detail-title"
			className="rr-dialog"
			onKeyDown={event => {
				if (
					!canBrowse ||
					event.defaultPrevented ||
					event.nativeEvent.isComposing ||
					event.altKey ||
					event.ctrlKey ||
					event.metaKey ||
					event.shiftKey ||
					(event.key !== "ArrowLeft" && event.key !== "ArrowRight")
				)
					return;
				const target = event.target;
				if (
					target instanceof HTMLElement &&
					(target.isContentEditable ||
						target.closest(
							"input, textarea, select, audio, video, iframe, [role='slider'], [role='textbox'], .rr-editions__scroll"
						))
				)
					return;
				event.preventDefault();
				onMove(event.key === "ArrowRight" ? 1 : -1);
			}}
			onCancel={event => {
				event.preventDefault();
				onClose();
			}}
			onClick={event => {
				if (event.target !== ref.current) return;
				const box = event.currentTarget.getBoundingClientRect();
				if (
					event.clientX < box.left ||
					event.clientX > box.right ||
					event.clientY < box.top ||
					event.clientY > box.bottom
				)
					onClose();
			}}
		>
			<header className="rr-dialog-bar">
				<div className="rr-dialog-info">
					<span className={`rr-tag rr-tag-${record.format}`}>
						{formatName(record.format, locale)}
					</span>
					{record.year && (
						<span className="rr-dialog-year">{record.year}</span>
					)}
				</div>
				{canBrowse && (
					<div
						className="rr-dialog-nav"
						role="group"
						aria-label={t("Browse records", "Sirvi plaate")}
					>
						<button
							type="button"
							aria-label={t("Previous record", "Eelmine plaat")}
							aria-disabled={position === 0}
							title={t(
								"Previous record (←)",
								"Eelmine plaat (←)"
							)}
							onClick={() => onMove(-1)}
						>
							<ArrowLeftIcon
								width={19}
								height={19}
								aria-hidden="true"
							/>
						</button>
						<span role="status" aria-atomic="true">
							<span className="rr-sr">
								{t(
									`${record.title} by ${record.artist}, record `,
									`${record.artist} – ${record.title}, plaat `
								)}
							</span>
							{position + 1} / {total}
						</span>
						<button
							type="button"
							aria-label={t("Next record", "Järgmine plaat")}
							aria-disabled={position === total - 1}
							title={t("Next record (→)", "Järgmine plaat (→)")}
							onClick={() => onMove(1)}
						>
							<ArrowRightIcon
								width={19}
								height={19}
								aria-hidden="true"
							/>
						</button>
					</div>
				)}
				<button
					type="button"
					className="rr-dialog-close"
					onClick={onClose}
					autoFocus
					aria-label={t(
						"Close record details",
						"Sulge plaadi andmed"
					)}
				>
					<span>{t("Close", "Sulge")}</span>
					<svg
						viewBox="0 0 16 16"
						aria-hidden="true"
						width={16}
						height={16}
						fill="none"
						stroke="currentColor"
						strokeLinecap="round"
						strokeWidth="1.5"
					>
						<path d="M3 3l10 10M13 3L3 13" />
					</svg>
				</button>
			</header>
			<RecordContent
				key={record.copyId}
				record={record}
				versions={versions}
				query={query}
			/>
		</dialog>
	);
}

export function RecordContent({
	record,
	query,
	versions,
	copies,
	extras,
	standalone = false
}: {
	record: ShelfRecord;
	query?: string;
	versions: ShelfRecord[];
	copies?: string[];
	extras?: Extras;
	standalone?: boolean;
}) {
	const locale = useLocale();
	const t = translator(locale);
	useEffect(() => rememberRecord(record.copyId), [record.copyId]);
	const Heading = standalone ? "h1" : "h2";
	const [play, setPlay] = useState(false);
	const digital = record.metadataKind === "digital";
	const credit = artworkCredits.get(record.imageSource || "");
	const release = physicalReleases.find(item => item.recordId === record.id);
	const facts = [
		[
			t("Format", "Formaat"),
			[
				record.mediaCount && `${record.mediaCount} ×`,
				formatName(record.format, locale)
			]
				.filter(Boolean)
				.join(" ")
		],
		[
			record.editionDate
				? t("Edition date", "Ilmumisaeg")
				: digital
				? t("Digital release", "Digiväljaanne")
				: t("Album year", "Albumi ilmumisaasta"),
			record.editionDate || record.year
		],
		[
			digital
				? t("Digital label", "Digiväljaande plaadifirma")
				: t("Label", "Plaadifirma"),
			record.label
		],
		[t("Country", "Riik"), recordValue(record.country, locale)],
		[t("Catalogue number", "Katalooginumber"), record.catalogNumber],
		[t("Barcode", "Vöötkood"), record.barcode],
		[t("Packaging", "Ümbris"), recordValue(record.packaging, locale)],
		[t("Colour", "Värv"), recordValue(record.color, locale)],
		[t("Tracks", "Lugude arv"), record.tracks]
	];

	return (
		<div className="rr-detail-content">
			{standalone && <PlinthHost />}
			<div className="rr-detail-art">
				<RecordArt record={record} slot="detail" />
				{credit && (
					<p className="rr-credit">
						{t(
							"Artwork via " + credit,
							"Kaanepildi allikas – " + credit
						)}
					</p>
				)}
			</div>
			<div className="rr-detail-copy">
				<div className="rr-detail-title">
					{standalone && (
						<span className={`rr-tag rr-tag-${record.format}`}>
							{formatName(record.format, locale)}
						</span>
					)}
					<Heading id="rr-detail-title">{record.title}</Heading>
					<a
						className="rr-artist rr-artist-link"
						href={localPath(artistPath(record.artist), locale)}
					>
						{record.artist}
					</a>
				</div>
				{record.description && (
					<p className="rr-description">
						{recordDescription(record.description, locale)}
					</p>
				)}
				<dl className="rr-facts">
					{record.edition && (
						<div>
							<dt>{t("Copies", "Eksemplarid")}</dt>
							<dd className="rr-source-links">
								{copies
									? copies.map((id, i) => (
											<a
												key={id}
												href={localPath(
													"/physical-media#record=" +
														encodeURIComponent(id),
													locale
												)}
											>
												{t(
													`Copy ${i + 1}`,
													`${i + 1}. eksemplar`
												)}
											</a>
									  ))
									: t(
											`${record.edition.number} of ${record.edition.count}`,
											`${record.edition.number} / ${record.edition.count}`
									  )}
							</dd>
						</div>
					)}
					{facts.map(([label, value]) =>
						value ? (
							<div key={label}>
								<dt>{label}</dt>
								<dd>{value}</dd>
							</div>
						) : null
					)}
					{record.references.length > 0 && (
						<div>
							<dt>
								{!record.editionConfirmed
									? t("Possible matches", "Võimalikud vasted")
									: t(
											"Data provided by",
											record.references.length === 1
												? "Andmeallikas"
												: "Andmeallikad"
									  )}
							</dt>
							<dd className="rr-source-links">
								{record.references.map(source => (
									<a
										key={source.url}
										href={source.url}
										target="_blank"
										rel="noopener noreferrer"
									>
										{referenceLabel(source, locale)}
									</a>
								))}
							</dd>
						</div>
					)}
				</dl>
				{!record.editionConfirmed && (
					<p className="rr-credit">
						{digital
							? t(
									"These details are from the digital release. I haven’t verified the pressing yet.",
									"Andmed pärinevad digiväljaandelt. Ma pole veel kontrollinud, millise pressiga on tegu."
							  )
							: t(
									"The exact pressing is still unverified.",
									"Täpne väljaanne on veel kontrollimata."
							  )}{" "}
						{record.format === "cd" && (
							<a
								href={localPath(
									"/blog/cd-matrix-codes-guide",
									locale
								)}
							>
								{t(
									"How to identify a CD",
									"Kuidas CD väljaannet tuvastada"
								)}
							</a>
						)}
					</p>
				)}
				<div className="rr-detail-actions">
					<ShelfLink record={record} />
					{release && (
						<a
							href={localPath(releasePath(release), locale)}
							className="rr-link-button"
						>
							{t("Release credits", "Väljaande tegijad")}
						</a>
					)}
					{record.spotifyUrl && !play && (
						<button
							type="button"
							className="rr-button rr-dark-button"
							onClick={() => setPlay(true)}
						>
							{t("Listen on Spotify", "Kuula Spotifys")}
						</button>
					)}
					{record.spotifyUrl && <SpotifyLink record={record} />}
					<CopyLink
						className="rr-link-button"
						href={positionLink(recordPath(record), query)}
						label={t("Copy link", "Kopeeri link")}
					/>
					{versions.length > 1 && (
						<button
							type="button"
							className="rr-link-button"
							onClick={event =>
								event.currentTarget
									.closest(".rr-detail-content")
									?.querySelector(".rr-editions")
									?.scrollIntoView({ block: "start" })
							}
						>
							{t(
								`Compare ${versions.length} editions`,
								`Võrdle ${versions.length} väljaannet`
							)}
						</button>
					)}
				</div>
				{play && <SpotifyEmbed record={record} />}
			</div>
			<RecordExtras
				key={record.copyId}
				record={record}
				initial={extras}
				query={query}
			/>
			<EditionComparison versions={versions} current={record.id} />
		</div>
	);
}
