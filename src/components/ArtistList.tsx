import Image from "next/image";
import { ChartCarousel } from "./ChartCarousel";
import type { Recovery } from "./ListeningRetry";
import type { RankedArtist } from "../lib/listeningHistory";
import { RankBadge } from "./RankBadge";

interface ArtistListProps {
	artists?: RankedArtist[];
	recovery?: Recovery;
	priority?: boolean;
	isActive?: boolean;
	onActivate?: () => void;
}

export function ArtistList({
	artists,
	recovery,
	priority = false,
	isActive = false,
	onActivate
}: ArtistListProps) {
	return (
		<ChartCarousel
			label={"Top artists"}
			kind="artists"
			count={artists?.length}
			recovery={recovery}
			isActive={isActive}
			onActivate={onActivate}
		>
			{artists?.map((artist, index) => (
				<ArtistCard
					key={artist.id}
					artist={artist}
					rank={index + 1}
					priority={priority}
				/>
			))}
		</ChartCarousel>
	);
}

interface ArtistCardProps {
	artist: RankedArtist;
	rank: number;
	priority: boolean;
}

function ArtistCard({ artist, rank, priority }: ArtistCardProps) {
	const imageUrl = artist.image;

	return (
		<a
			href={artist.url}
			target="_blank"
			rel="noopener noreferrer"
			className="group flex snap-start snap-always flex-col"
		>
			<div className="relative aspect-square w-full overflow-hidden rounded-lg bg-slate-900">
				<RankBadge rank={rank} />
				{imageUrl ? (
					<Image
						src={imageUrl}
						alt={artist.name}
						width={320}
						height={320}
						sizes="(min-width: 1024px) 10.5rem, (min-width: 768px) 10rem, (min-width: 480px) 9rem, 8.25rem"
						loading={priority ? "eager" : "lazy"}
						className="h-full w-full object-cover rounded-lg transition duration-300 group-hover:scale-[1.02]"
					/>
				) : (
					<div className="flex h-full w-full items-center justify-center text-2xl font-bold text-subtle">
						{artist.name.charAt(0)}
					</div>
				)}
			</div>
			<p className="mt-2 min-h-10 w-full text-sm font-bold leading-snug text-white line-clamp-2 transition group-hover:text-violet-300">
				{artist.name}
			</p>
		</a>
	);
}
