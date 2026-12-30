"use client";

import { useEffect, useRef } from "react";
import { ChevronDownIcon } from "@heroicons/react/20/solid";
import { localPath, translator } from "../../lib/i18n";
import type { PressingArchive } from "../../lib/pressingArchive";
import type { ShelfRecord } from "../../lib/shelfRecord";
import { useLocale } from "../useLocale";
import { pressingLabel, trackGroups } from "./pressingLabels";

type Props = {
	details: PressingArchive;
	format: ShelfRecord["format"];
	/** The exact position selected by the search result, e.g. A8. */
	query?: string;
};

function Tracklist({ details, query }: Props) {
	const locale = useLocale();
	const t = translator(locale);
	const hit = useRef<HTMLLIElement>(null);
	const match = details.tracks.find(track => track.position === query);
	useEffect(() => {
		const row = hit.current;
		if (!row || (!row.closest("dialog") && location.hash !== "#tracklist"))
			return;
		// The shelf resets its dialog scroll position when switching copies.
		const frame = requestAnimationFrame(() =>
			row.scrollIntoView({ block: "center", behavior: "instant" })
		);
		return () => cancelAnimationFrame(frame);
	}, [details.releaseId, query]);

	return (
		<details id="tracklist" open={!!match}>
			<summary>
				{t("Tracklist", "Lugude nimekiri")}
				{match && (
					<small>
						{t("Track ", "Lugu ")}
						{match.position}
					</small>
				)}
				<ChevronDownIcon width={20} height={20} aria-hidden="true" />
			</summary>
			<div className="rr-track-groups">
				{trackGroups(details.tracks, locale).map(group => (
					<div key={group.tracks[0].position}>
						{group.label && (
							<p className="rr-pressing-label">{group.label}</p>
						)}
						<ol aria-label={group.label || undefined}>
							{group.tracks.map(track => (
								<li
									key={track.position}
									className="rr-track"
									data-position={track.position}
									data-match={track === match || undefined}
									ref={track === match ? hit : undefined}
								>
									{track.heading && (
										<p className="rr-track-heading">
											{pressingLabel(
												track.heading,
												locale
											)}
										</p>
									)}
									<span className="rr-track-pos">
										{track.position}
									</span>
									<div>
										{track === match && (
											<span className="rr-sr">
												{t(
													"Search match",
													"Otsinguvaste"
												)}{" "}
											</span>
										)}
										<span className="rr-track-title">
											{track.title}
										</span>
										{(track.artist || track.featuring) && (
											<small>
												{[
													track.artist,
													track.featuring &&
														"feat. " +
															track.featuring
												]
													.filter(Boolean)
													.join(" · ")}
											</small>
										)}
									</div>
									{track.duration && (
										<span className="rr-track-time">
											{track.duration}
										</span>
									)}
								</li>
							))}
						</ol>
					</div>
				))}
			</div>
		</details>
	);
}

function Pressing({ details, format }: Props) {
	const locale = useLocale();
	const t = translator(locale);
	const label = (name: string) => pressingLabel(name, locale);
	const matrixLabel = t(
		"Matrix / Runout",
		format === "vinyl" ? "Väljajooksusoone märgistus" : "Maatriksikood"
	);
	// A matrix and SID codes can describe different variants. Group only by
	// their explicit source descriptions, never by order or similar values.
	const groups = new Map<string, PressingArchive["identifiers"]>();
	for (const item of details.identifiers) {
		const name = item.description || "";
		const group = groups.get(name);
		if (group) group.push(item);
		else groups.set(name, [item]);
	}
	return (
		<details id="pressing">
			<summary>
				{t("Pressing details", "Väljaande andmed")}
				<ChevronDownIcon width={20} height={20} aria-hidden="true" />
			</summary>
			<p className="rr-pressing-source">
				<a
					href={
						"https://www.discogs.com/release/" + details.releaseId
					}
					target="_blank"
					rel="noopener noreferrer"
				>
					Discogs #{details.releaseId}
				</a>
				{" · "}
				{t(
					"These details describe the release. Markings on individual copies may differ.",
					"Andmed käivad selle väljaande kohta. Eri eksemplaride märgistus võib erineda."
				)}{" "}
				{format === "cd" && (
					<a
						href={localPath(
							"/blog/cd-matrix-codes-guide#disc-map",
							locale
						)}
					>
						{t("Where to find CD codes", "Kust CD-lt koode leida")}
					</a>
				)}
			</p>
			{details.manufacturing.length > 0 && (
				<dl className="rr-manufacturing">
					{details.manufacturing.map(({ role, name }, i) => (
						<div key={i}>
							<dt>{label(role)}</dt>
							<dd>{name}</dd>
						</div>
					))}
				</dl>
			)}
			{groups.size > 0 && (
				<div className="rr-markings">
					{Array.from(groups, ([name, items]) => (
						<div key={name}>
							{name && (
								<p className="rr-pressing-label">
									{label(name)}
								</p>
							)}
							<dl>
								{items.map(({ type, value }, i) => (
									<div key={i}>
										<dt>
											{type === "Matrix / Runout"
												? matrixLabel
												: label(type)}
										</dt>
										<dd>
											<code>{value}</code>
										</dd>
									</div>
								))}
							</dl>
						</div>
					))}
				</div>
			)}
		</details>
	);
}

export function PressingDetails(props: Props) {
	const { tracks, manufacturing, identifiers } = props.details;
	return (
		<div className="rr-pressing-details">
			{tracks.length > 0 && <Tracklist {...props} />}
			{(manufacturing.length > 0 || identifiers.length > 0) && (
				<Pressing {...props} />
			)}
		</div>
	);
}
