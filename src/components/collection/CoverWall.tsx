import type { KeyboardEvent } from "react";
import { localPath, translator } from "../../lib/i18n";
import { toneOf, tones, type Tone } from "../../lib/coverColours";
import { recordPath } from "../../lib/recordPath";
import { formatName } from "../../lib/recordLabels";
import type { ShelfRecord } from "../../lib/shelfRecord";
import { useLocale } from "../useLocale";
import { RecordArt } from "./RecordArt";

const names = {
	en: {
		all: "All colours",
		red: "Red",
		orange: "Orange",
		yellow: "Yellow",
		green: "Green",
		blue: "Blue",
		purple: "Purple",
		pink: "Pink",
		light: "Light",
		dark: "Dark",
		unknown: "Unsorted"
	},
	et: {
		all: "Kõik värvid",
		red: "Punane",
		orange: "Oranž",
		yellow: "Kollane",
		green: "Roheline",
		blue: "Sinine",
		purple: "Lilla",
		pink: "Roosa",
		light: "Hele",
		dark: "Tume",
		unknown: "Määramata"
	}
};

export function Spectrum({
	records,
	selected,
	onSelect
}: {
	records: ShelfRecord[];
	selected?: Tone;
	onSelect: (colour?: Tone) => void;
}) {
	const locale = useLocale();
	const t = translator(locale);
	const counts = new Map<Tone, number>();
	for (const r of records) {
		const band = toneOf(r);
		counts.set(band, (counts.get(band) ?? 0) + 1);
	}
	return (
		<div
			className="rr-spectrum"
			role="group"
			aria-label={t(
				"Filter by cover colour",
				"Filtreeri kaane värvi järgi"
			)}
		>
			{[undefined, ...tones].map(band => {
				const count = band ? counts.get(band) ?? 0 : records.length;
				if (band === "unknown" && !count && selected !== band)
					return null;
				return (
					<button
						type="button"
						key={band ?? "all"}
						data-band={band ?? "all"}
						aria-pressed={band === selected}
						disabled={!!band && !count && band !== selected}
						onClick={() =>
							onSelect(band === selected ? undefined : band)
						}
					>
						{names[locale][band ?? "all"]} <span>{count}</span>
					</button>
				);
			})}
		</div>
	);
}

// Use the rendered grid rather than assuming a column count at browser zoom.
function navigate(e: KeyboardEvent<HTMLAnchorElement>) {
	if (
		e.altKey ||
		e.ctrlKey ||
		e.metaKey ||
		e.shiftKey ||
		e.defaultPrevented ||
		![
			"ArrowLeft",
			"ArrowRight",
			"ArrowUp",
			"ArrowDown",
			"Home",
			"End"
		].includes(e.key)
	)
		return;
	const list = e.currentTarget.closest("ul");
	if (!list) return;
	const links = Array.from(
		list.querySelectorAll<HTMLAnchorElement>("a.rr-record")
	);
	const i = links.indexOf(e.currentTarget);
	const width = getComputedStyle(list).gridTemplateColumns.split(" ").length;
	const next = (
		{
			ArrowLeft: i - 1,
			ArrowRight: i + 1,
			ArrowDown: i + width,
			ArrowUp: i - width,
			Home: 0,
			End: links.length - 1
		} as Record<string, number>
	)[e.key];
	e.preventDefault();
	links[next]?.focus();
}
export function WallTile({
	record,
	onOpen
}: {
	record: ShelfRecord;
	onOpen: (r: ShelfRecord) => void;
}) {
	const locale = useLocale();
	const label = [
		record.artist + " – " + record.title,
		formatName(record.format, locale),
		record.catalogNumber
	]
		.filter(Boolean)
		.join(" · ");
	return (
		<li>
			<a
				className="rr-record"
				href={localPath(recordPath(record), locale)}
				aria-label={label}
				title={label}
				onKeyDown={navigate}
				onClick={e => {
					if (
						e.button ||
						e.metaKey ||
						e.ctrlKey ||
						e.altKey ||
						e.shiftKey
					)
						return;
					e.preventDefault();
					onOpen(record);
				}}
			>
				<span className="rr-record-cover">
					<RecordArt record={record} slot="wall" />
				</span>
				<span className="rr-wall-caption" aria-hidden="true">
					{record.artist}
					<b>{record.title}</b>
				</span>
			</a>
		</li>
	);
}
