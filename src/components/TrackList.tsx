import Image from "next/image";
import { ChartCarousel } from "./ChartCarousel";
import type { Recovery } from "./ListeningRetry";
import type { RankedTrack } from "../lib/listeningHistory";
import { RankBadge } from "./RankBadge";

interface TrackListProps {
	label?: string;
	tracks?: RankedTrack[];
	recovery?: Recovery;
	priority?: boolean;
	isActive?: boolean;
	onActivate?: () => void;
}

export function TrackList({
	label = "Top tracks",
	tracks,
	recovery,
	priority = false,
	isActive = false,
	onActivate
}: TrackListProps) {
	return (
		<ChartCarousel
			label={label}
			kind="tracks"
			count={tracks?.length}
			recovery={recovery}
			isActive={isActive}
			onActivate={onActivate}
		>
			{tracks?.map((track, index) => (
				<Track
					key={track.id}
					track={track}
					rank={index + 1}
					priority={priority && index < 4}
				/>
			))}
		</ChartCarousel>
	);
}

interface TrackProps {
	track: RankedTrack;
	rank: number;
	priority: boolean;
}

function Track({ track, rank, priority }: TrackProps) {
	const { image: coverUrl, artists: artistLine, year: releaseYear } = track;

	return (
		<a
			href={track.url}
			target="_blank"
			rel="noopener noreferrer"
			className="group flex snap-start snap-always flex-col"
		>
			<div className="relative aspect-square w-full overflow-hidden rounded-lg bg-slate-900">
				<RankBadge rank={rank} />
				{coverUrl ? (
					<Image
						src={coverUrl}
						alt={track.name}
						width={512}
						height={512}
						sizes="(min-width: 1024px) 10.5rem, (min-width: 768px) 10rem, (min-width: 480px) 9rem, 8.25rem"
						loading={priority ? "eager" : "lazy"}
						className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
					/>
				) : null}
			</div>

			<div className="mt-2 flex min-h-[4.75rem] min-w-0 flex-col">
				<p className="font-bold text-sm leading-snug text-white line-clamp-2 transition group-hover:text-violet-300">
					{track.name}
				</p>
				<p className="mt-0.5 text-xs leading-snug text-muted line-clamp-1">
					{artistLine}
				</p>
				{releaseYear ? (
					<p className="mt-0.5 text-xs text-subtle">{releaseYear}</p>
				) : null}
			</div>
		</a>
	);
}
