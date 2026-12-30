"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import useSWR from "swr";
import { localPath, translator } from "../../lib/i18n";
import type { RecordExtras as Extras } from "../../lib/recordExtras";
import { formatName } from "../../lib/recordLabels";
import type { ShelfRecord } from "../../lib/shelfRecord";
import { useLocale } from "../useLocale";
import { PressingDetails } from "./PressingDetails";
import { RecordArt } from "./RecordArt";
import "../../styles/pressing-details.css";
import "../../styles/record-extras.css";

type Photo = Extras["images"][number];

function Gallery({
	images,
	heading: Heading,
	reference
}: {
	images: Photo[];
	heading: "h2" | "h3" | "h4";
	reference?: boolean;
}) {
	const t = translator(useLocale());
	const viewer = useRef<HTMLDialogElement>(null);
	const [selected, select] = useState<Photo>();
	const [failed, setFailed] = useState<string[]>([]);
	const visible = images.filter(({ src }) => !failed.includes(src));
	if (!visible.length) return null;
	return (
		<section className="rr-extra rr-gallery">
			<Heading>
				{reference
					? t("Edition photos", "Väljaande fotod")
					: t("My photos", "Minu fotod")}
			</Heading>
			{reference && (
				<p className="rr-credit">
					{t(
						"Reference photos from Discogs. My copy may differ.",
						"Näidisfotod Discogsist. Minu eksemplar võib pildil olevast erineda."
					)}
				</p>
			)}
			<div className="rr-photos">
				{visible.map(photo => (
					<button
						type="button"
						key={photo.src}
						aria-haspopup="dialog"
						onClick={() => {
							select(photo);
							viewer.current?.showModal();
						}}
					>
						<Image
							src={photo.src}
							width={156}
							height={156}
							unoptimized
							loading="lazy"
							referrerPolicy="no-referrer"
							alt=""
							onError={() =>
								setFailed(prev => [...prev, photo.src])
							}
						/>
						{photo.alt}
					</button>
				))}
			</div>
			<dialog
				ref={viewer}
				className="rr-photo-viewer"
				aria-label={selected?.alt}
				onCancel={event => event.stopPropagation()}
				onKeyDown={event => event.stopPropagation()}
				onClick={event => {
					if (event.target === event.currentTarget)
						viewer.current?.close();
				}}
			>
				<header>
					<span>{selected?.alt}</span>
					<button
						type="button"
						className="rr-link-button"
						onClick={() => viewer.current?.close()}
					>
						{t("Close photo", "Sulge foto")}
					</button>
				</header>
				{selected && (
					<Image
						src={selected.src}
						width={900}
						height={900}
						alt={selected.alt}
						referrerPolicy="no-referrer"
						unoptimized
						loading="eager"
					/>
				)}
			</dialog>
		</section>
	);
}

async function fetchExtras(url: string): Promise<Extras> {
	const response = await fetch(url, { signal: AbortSignal.timeout(16000) });
	if (!response.ok) throw new Error("Record details unavailable");
	return response.json();
}

export default function RecordExtras({
	record,
	initial,
	query
}: {
	record: ShelfRecord;
	initial?: Extras;
	query?: string;
}) {
	const locale = useLocale();
	const t = translator(locale);
	// Standalone pages already have their edition data. The shelf loads extra
	// fields only when someone opens a copy, keeping the catalogue payload small.
	const { data, error, mutate } = useSWR(
		initial
			? null
			: "/api/record-details/" +
					encodeURIComponent(record.copyId) +
					"?lang=" +
					locale,
		fetchExtras,
		{ shouldRetryOnError: false, revalidateOnFocus: false }
	);
	const extras = initial ?? data;
	if (!extras)
		return (
			<div className="rr-extra rr-credit" role="status">
				{error ? (
					<button
						type="button"
						className="rr-link-button"
						onClick={() => void mutate()}
					>
						{t(
							"Retry loading record details",
							"Proovi plaadi andmeid uuesti laadida"
						)}
					</button>
				) : (
					t("Loading record details…", "Laadin plaadi andmeid…")
				)}
			</div>
		);
	const { details, notes, images, related } = extras;
	const Heading = initial ? "h2" : "h3";
	return (
		<>
			{details && (
				<PressingDetails
					details={details}
					format={record.format}
					query={query}
				/>
			)}
			{notes.map(({ note, story, number, photos }) => (
				<section className="rr-extra rr-note" key={number ?? "note"}>
					<Heading>
						{t("Collector’s note", "Koguja märkus")}
						{number &&
							t(
								" · Copy " + number,
								" · " + number + ". eksemplar"
							)}
					</Heading>
					<p>{note}</p>
					{story && (
						<a href={localPath(story.href, locale)}>
							{story.label}
						</a>
					)}
					{photos && (
						<Gallery
							images={photos}
							heading={initial ? "h3" : "h4"}
						/>
					)}
				</section>
			))}
			{images.length > 0 && (
				<Gallery images={images} heading={Heading} reference />
			)}
			{related.length > 0 && (
				<section className="rr-extra rr-related">
					<Heading>
						{t("Related releases", "Seotud väljaanded")}
					</Heading>
					<div>
						{related.map(item => (
							<a
								key={item.href}
								href={localPath(item.href, locale)}
							>
								<RecordArt record={item} slot="selection" />
								<div>
									<small>{item.reason}</small>
									<strong>{item.title}</strong>
									<span>
										{[
											item.artist,
											formatName(item.format, locale),
											item.year
										]
											.filter(Boolean)
											.join(" · ")}
									</span>
								</div>
							</a>
						))}
					</div>
				</section>
			)}
		</>
	);
}
