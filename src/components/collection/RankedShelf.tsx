import { translator } from "../../lib/i18n";
import { useLocale } from "../useLocale";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { useMemo } from "react";
import type { RankedTrack } from "../../lib/listeningHistory";
import type { ShelfRecord } from "../../lib/shelfRecord";
import { formatName } from "../../lib/recordLabels";
import { copyLabel, rankedShelf } from "../../lib/rankedShelf";

function Matches({
	rows
}: {
	rows: ReturnType<typeof rankedShelf>["confirmed"];
}) {
	const locale = useLocale();
	const t = translator(locale);
	return (
		<ul>
			{rows.map(({ rank, track, copies }) => (
				<li key={track.id}>
					<span className="match-rank">
						#{String(rank).padStart(2, "0")}
					</span>
					<span>
						<strong>{track.name}</strong>{" "}
						<span className="match-credit">{track.artists}</span>
					</span>
					<span className="match-links">
						{copies.map((r, i) => (
							<a
								key={r.copyId}
								href={"#record=" + encodeURIComponent(r.copyId)}
							>
								{formatName(r.format, locale)}
								{copyLabel(copies, i)}
								<span className="rr-sr">
									,{" "}
									{t(
										`${r.title} by ${r.artist}`,
										`${r.artist} – ${r.title}`
									)}
								</span>
								<ChevronRightIcon
									aria-hidden="true"
									width={15}
									height={15}
								/>
							</a>
						))}
					</span>
				</li>
			))}
		</ul>
	);
}

export function RankedShelf({
	tracks,
	records
}: {
	tracks: RankedTrack[];
	records: ShelfRecord[];
}) {
	const locale = useLocale();
	const t = translator(locale);
	const { confirmed, possible, total } = useMemo(
		() => rankedShelf(records, tracks),
		[records, tracks]
	);
	if (!total || !tracks.some(t => t.album)) return null;
	if (!confirmed.length && !possible.length)
		return (
			<p className="rr-track-empty">
				{total === 1
					? t(
							"No matching albums on my shelf for this track.",
							"Selle loo albumit minu riiulil pole."
					  )
					: t(
							`No matching albums on my shelf for these ${total} tracks.`,
							`Minu riiuli albumitel ei ole ühtegi neist ${total} loost.`
					  )}
			</p>
		);
	return (
		<details className="rr-track-shelf">
			<summary>
				<span>
					<strong>
						{confirmed.length}
						{t(" of ", " / ")}
						{total}
					</strong>{" "}
					{total === 1
						? t(
								"track from albums on my shelf",
								"lugu minu riiulil olevalt albumilt"
						  )
						: t(
								"tracks from albums on my shelf",
								"lugu minu riiulil olevatelt albumitelt"
						  )}
				</span>
				{possible.length > 0 && (
					<span className="match-possible">
						{possible.length}{" "}
						{possible.length === 1
							? t("possible match", "võimalik vaste")
							: t("possible matches", "võimalikku vastet")}
					</span>
				)}
				<span className="match-expand" aria-hidden="true">
					+
				</span>
			</summary>
			{confirmed.length > 0 && <Matches rows={confirmed} />}
			{possible.length > 0 && (
				<div className="match-maybe">
					<h4>{t("Possible matches", "Võimalikud vasted")}</h4>
					<p>
						{t(
							"The album title and artist match. Only matching Spotify album IDs count toward the total.",
							"Albumi pealkiri ja artist kattuvad. Kokku lähevad arvesse ainult sama Spotify albumi ID-ga vasted."
						)}
					</p>
					<Matches rows={possible} />
				</div>
			)}
		</details>
	);
}
