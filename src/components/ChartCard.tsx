import Image from "next/image";
import { translator } from "../lib/i18n";
import { useLocale } from "./useLocale";
import type { RankedArtist, RankedTrack } from "../lib/listeningHistory";

export function ChartCard({
	item,
	rank
}: {
	item: RankedTrack | RankedArtist;
	rank: number;
}) {
	const t = translator(useLocale());
	const track = "artists" in item ? item : null;
	const caption =
		track && [track.artists, track.year].filter(Boolean).join(" · ");

	return (
		<a
			className="rr-chart-card"
			href={item.url}
			target="_blank"
			rel="noopener noreferrer"
			title={caption ? `${item.name} — ${caption}` : item.name}
			draggable={false}
		>
			<span className="rr-chart-cover aspect-square">
				{item.image ? (
					<Image
						src={item.image}
						alt=""
						width={480}
						height={480}
						draggable={false}
						sizes="(min-width: 72rem) 13rem, (min-width: 48rem) 23vw, (min-width: 35rem) 30vw, 46vw"
					/>
				) : (
					<span aria-hidden="true">{item.name.charAt(0)}</span>
				)}
			</span>
			<span className="rr-chart-info">
				<span className="rr-chart-rank">
					<span className="rr-sr">{t("Rank ", "Koht ")}</span>
					{String(rank).padStart(2, "0")}
				</span>
				<span className="rr-chart-name">{item.name}</span>
				{track && (
					<span className="rr-chart-meta">
						<span>{track.artists}</span>
						{track.year && <span> · {track.year}</span>}
					</span>
				)}
			</span>
		</a>
	);
}
