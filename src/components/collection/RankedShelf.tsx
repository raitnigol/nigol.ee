import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { useMemo } from "react";
import type { RankedTrack } from "../../lib/listeningHistory";
import type { ShelfRecord } from "../../lib/shelfRecord";
import { formatNames } from "../../lib/recordPath";
import { copyLabel, rankedShelf } from "../../lib/rankedShelf";

function Matches({
	rows
}: {
	rows: ReturnType<typeof rankedShelf>["confirmed"];
}) {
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
								{formatNames[r.format]}
								{copyLabel(copies, i)}
								<span className="rr-sr">
									, {r.title} by {r.artist}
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
	const { confirmed, possible, total } = useMemo(
		() => rankedShelf(records, tracks),
		[records, tracks]
	);
	if (!total || !tracks.some(t => t.album)) return null;
	if (!confirmed.length && !possible.length)
		return (
			<p className="rr-track-empty">
				No matching albums on my shelf for{" "}
				{total === 1 ? "this track" : "these " + total + " tracks"}.
			</p>
		);
	return (
		<details className="rr-track-shelf">
			<summary>
				<span>
					<strong>
						{confirmed.length} of {total}
					</strong>{" "}
					{total === 1 ? "track" : "tracks"} from albums on my shelf
				</span>
				{possible.length > 0 && (
					<span className="match-possible">
						{possible.length} possible{" "}
						{possible.length === 1 ? "match" : "matches"}
					</span>
				)}
				<span className="match-expand" aria-hidden="true">
					+
				</span>
			</summary>
			{confirmed.length > 0 && <Matches rows={confirmed} />}
			{possible.length > 0 && (
				<div className="match-maybe">
					<h4>Possible matches</h4>
					<p>
						The album title and artist match. Only matching Spotify
						album IDs count toward the total.
					</p>
					<Matches rows={possible} />
				</div>
			)}
		</details>
	);
}
