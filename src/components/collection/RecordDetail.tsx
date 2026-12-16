"use client";

import { useEffect, useRef, useState } from "react";
import { PlinthHost, ShelfLink } from "./Plinth";
import { physicalReleases, releasePath } from "../../data/pohhu";
import { EditionComparison } from "./EditionComparison";
import { CopyLink } from "../CopyLink";
import { artistPath } from "../../lib/catalogue";
import { recordPath } from "../../lib/recordPath";
import type { ShelfRecord } from "../../lib/shelfRecord";
import { formatNames, RecordArt, SpotifyEmbed, SpotifyLink } from "./RecordArt";

const artworkCredits = new Map([
	["spotify", "Spotify"],
	["discogs", "Discogs"],
	["musicbrainz", "MusicBrainz"],
	["coverartarchive", "Cover Art Archive"]
]);

export function RecordDetail({
	record,
	versions,
	onClose
}: {
	record: ShelfRecord;
	versions: ShelfRecord[];
	onClose: () => void;
}) {
	const ref = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		const dialog = ref.current;
		const opener = document.activeElement;
		dialog?.showModal();
		return () => {
			dialog?.close();
			if (opener instanceof HTMLElement && opener.isConnected)
				opener.focus({ preventScroll: true });
		};
	}, []);

	return (
		<dialog
			ref={ref}
			aria-labelledby="rr-detail-title"
			className="rr-dialog"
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
				<span className={`rr-tag rr-tag-${record.format}`}>
					{formatNames[record.format]}
				</span>
				{record.year && (
					<span className="rr-dialog-year">{record.year}</span>
				)}
				<button
					type="button"
					onClick={onClose}
					autoFocus
					aria-label="Close record details"
				>
					Close{" "}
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
			<RecordContent record={record} versions={versions} />
		</dialog>
	);
}

export function RecordContent({
	record,
	versions,
	standalone = false
}: {
	record: ShelfRecord;
	versions: ShelfRecord[];
	standalone?: boolean;
}) {
	const Heading = standalone ? "h1" : "h2";
	const [play, setPlay] = useState(false);
	const digital = record.metadataKind === "digital";
	const credit = artworkCredits.get(record.imageSource || "");
	const release = physicalReleases.find(item => item.recordId === record.id);
	const facts = [
		[
			"Format",
			[
				record.mediaCount && `${record.mediaCount} ×`,
				formatNames[record.format]
			]
				.filter(Boolean)
				.join(" ")
		],
		[
			record.editionDate
				? "Edition date"
				: digital
				? "Digital release"
				: "Album year",
			record.editionDate || record.year
		],
		[digital ? "Digital label" : "Label", record.label],
		["Country", record.country],
		["Catalogue number", record.catalogNumber],
		["Packaging", record.packaging],
		["Colour", record.color],
		["Tracks", record.tracks]
	];

	return (
		<div className="rr-detail-content">
			{standalone && <PlinthHost />}
			<div className="rr-detail-art">
				<RecordArt record={record} slot="detail" />
				{credit && <p className="rr-credit">Artwork via {credit}</p>}
			</div>
			<div className="rr-detail-copy">
				<div className="rr-detail-title">
					{standalone && (
						<span className={`rr-tag rr-tag-${record.format}`}>
							{formatNames[record.format]}
						</span>
					)}
					<Heading id="rr-detail-title">{record.title}</Heading>
					<a
						className="rr-artist rr-artist-link"
						href={artistPath(record.artist)}
					>
						{record.artist} <span aria-hidden="true">→</span>
					</a>
				</div>
				{record.description && (
					<p className="rr-description">{record.description}</p>
				)}
				<dl className="rr-facts">
					{facts.map(([label, value]) =>
						value ? (
							<div key={label}>
								<dt>{label}</dt>
								<dd>{value}</dd>
							</div>
						) : null
					)}
				</dl>
				{digital && !record.editionConfirmed && (
					<p className="rr-credit">
						These details are from the digital release. I haven’t
						verified the pressing yet.
					</p>
				)}
				{record.references.length > 0 && (
					<div className="rr-source-links">
						{record.references.map((source, index) => (
							<a
								key={index}
								href={source.url}
								target="_blank"
								rel="noopener noreferrer"
							>
								{source.provider === "discogs"
									? "Data provided by Discogs"
									: "MusicBrainz"}{" "}
								↗
							</a>
						))}
					</div>
				)}
				<div className="rr-detail-actions">
					<ShelfLink record={record} />
					{release && (
						<a
							href={releasePath(release)}
							className="rr-link-button"
						>
							Release credits →
						</a>
					)}
					{record.spotifyUrl && !play && (
						<button
							type="button"
							className="rr-button rr-dark-button"
							onClick={() => setPlay(true)}
						>
							Listen on Spotify
						</button>
					)}
					{record.spotifyUrl && <SpotifyLink record={record} />}
					<CopyLink
						className="rr-link-button"
						href={recordPath(record.id)}
						label="Copy link"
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
							Compare {versions.length} editions ↓
						</button>
					)}
				</div>
				{play && <SpotifyEmbed record={record} />}
			</div>
			<EditionComparison versions={versions} current={record.id} />
		</div>
	);
}
