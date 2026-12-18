"use client";
import { translator } from "../../lib/i18n";
import { useLocale } from "../useLocale";

import { useMemo, useState } from "react";
import { matcher } from "../../lib/catalogue";
import type { RoomState } from "./collectionPosition";
import type { ShelfRecord } from "../../lib/shelfRecord";
import { formatName } from "../../lib/recordLabels";
import { RecordArt, SpotifyEmbed, SpotifyLink } from "./RecordArt";

export function ListeningRoom({
	records,
	state,
	onChange
}: {
	records: ShelfRecord[];
	state?: RoomState;
	onChange: (value: RoomState) => void;
}) {
	const locale = useLocale();
	const t = translator(locale);
	const room = state ?? { format: "all", limit: 5, query: "" };
	const { format, query, limit, chosen } = room;
	// Restore the space taken by a player, but never start an embed on reload.
	const [playing, setPlaying] = useState<string>();
	function play(copyId: string) {
		onChange({ ...room, chosen: copyId, playerOpen: true });
		setPlaying(copyId);
	}
	const available = useMemo(
		() =>
			records.filter(
				record =>
					record.spotifyUrl && record.spotifyId && record.spotifyType
			),
		[records]
	);
	const matches = useMemo(() => {
		const seen = new Set<string>();
		const match = matcher(query);
		return available.filter(record => {
			if (format !== "all" && format !== record.format) return false;
			if (!match(record.title, record.artist)) return false;
			if (seen.has(record.spotifyUrl!)) return false;
			seen.add(record.spotifyUrl!);
			return true;
		});
	}, [available, format, query]);
	if (!available.length) return null;
	const selected =
		matches.find(record => record.copyId === chosen) || matches[0];
	const formats = (["all", "cd", "vinyl", "mixed"] as const).filter(
		value =>
			value === "all" || available.some(record => record.format === value)
	);
	return (
		<div className="rr-listening-layout">
			<div>
				<div className="rr-listening-tools">
					<div
						className="rr-tab-group"
						role="group"
						aria-label={t("Listening format", "Vali formaat")}
					>
						{formats.map(value => (
							<button
								type="button"
								key={value}
								aria-pressed={format === value}
								onClick={() => {
									onChange({
										...room,
										format: value,
										limit: 5,
										playerOpen: false
									});
									setPlaying(undefined);
								}}
							>
								{value === "all"
									? t("All", "Kõik")
									: formatName(value, locale)}
							</button>
						))}
					</div>
					<label>
						<span className="rr-sr">
							{t(
								"Search Spotify releases in the collection",
								"Otsi kogust Spotifys saadaolevaid väljaandeid"
							)}
						</span>
						<input
							type="search"
							placeholder={t(
								"Find a release…",
								"Otsi väljaannet…"
							)}
							value={query}
							onChange={event => {
								onChange({
									...room,
									query: event.target.value,
									limit: 5,
									playerOpen: false
								});
								setPlaying(undefined);
							}}
						/>
					</label>
				</div>
				{matches.length === 0 && (
					<p role="status">
						{t(
							"No matching Spotify releases.",
							"Spotifyst ei leitud ühtki sobivat väljaannet."
						)}
					</p>
				)}
				<ul className="rr-play-list">
					{matches.slice(0, limit).map(record => (
						<li key={record.copyId}>
							<button
								type="button"
								aria-pressed={
									record.copyId === selected?.copyId
								}
								onClick={() => {
									play(record.copyId);
								}}
							>
								<RecordArt record={record} slot="list" />
								<span>
									<strong>{record.title}</strong>
									<small>{record.artist}</small>
								</span>
								<span
									aria-hidden="true"
									className="rr-play-icon"
								>
									▶
								</span>
							</button>
						</li>
					))}
				</ul>
				{limit < matches.length && (
					<button
						type="button"
						className="rr-link-button"
						onClick={event => {
							const list =
								event.currentTarget.previousElementSibling;
							onChange({ ...room, limit: limit + 8 });
							if (event.detail === 0)
								requestAnimationFrame(() =>
									list?.children[limit]
										?.querySelector("button")
										?.focus()
								);
						}}
					>
						{t("More releases", "Rohkem väljaandeid")}
					</button>
				)}
			</div>
			{selected && (
				<div className="rr-deck">
					<div className="rr-deck-selection">
						<RecordArt record={selected} slot="deck" />
						<div>
							<span className="rr-kicker">
								{formatName(selected.format, locale)}
								{selected.year && ` · ${selected.year}`}
							</span>
							<h3>{selected.title}</h3>
							<p>{selected.artist}</p>
						</div>
					</div>
					{playing === selected.copyId ? (
						<SpotifyEmbed record={selected} />
					) : (
						<button
							type="button"
							className="rr-button rr-acid-button"
							style={
								room.playerOpen && chosen === selected.copyId
									? {
											height: 152,
											marginTop: "0.3rem",
											width: "100%"
									  }
									: undefined
							}
							onClick={() => play(selected.copyId)}
						>
							{t("Load Spotify player", "Laadi Spotify pleier")}
						</button>
					)}
					<SpotifyLink record={selected} />
				</div>
			)}
		</div>
	);
}
