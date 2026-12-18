import { getArtistImageUrl, getReleaseYear } from "./spotify";

const ranges = ["short", "medium", "long"] as const;
type Range = (typeof ranges)[number];

export interface RankedTrack {
	id: string;
	name: string;
	url: string;
	image: string | null;
	artists: string;
	year: string | null;
	album?: { id: string | null; name: string; artists: string[] };
}

export interface RankedArtist {
	id: string;
	name: string;
	url: string;
	image: string | null;
}

export interface Rankings {
	tracks: Partial<Record<Range, SpotifyApi.UsersTopTracksResponse>>;
	artists: Partial<Record<Range, SpotifyApi.UsersTopArtistsResponse>>;
}

export interface ListeningHistory {
	unavailable?: { tracks: Range[]; artists: Range[] };
	tracks: Record<Range, RankedTrack[]>;
	artists: RankedArtist[];
	genres: Record<Range, string[]>;
}

function topGenres(artists: SpotifyApi.ArtistObjectFull[]) {
	const counts = new Map<string, number>();
	for (const artist of artists) {
		for (const genre of artist.genres ?? []) {
			const name = genre.trim().toLowerCase();
			if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
		}
	}
	return [...counts]
		.sort(
			([a, countA], [b, countB]) => countB - countA || a.localeCompare(b)
		)
		.slice(0, 8)
		.map(([name]) => name);
}

// Send only what the public cards and genre summaries actually render.
export function projectListeningHistory(data: Rankings): ListeningHistory {
	const history: ListeningHistory = {
		tracks: { short: [], medium: [], long: [] },
		genres: { short: [], medium: [], long: [] },
		artists: (data.artists.long?.items ?? []).map(artist => ({
			id: artist.id,
			name: artist.name,
			url: artist.external_urls.spotify,
			image: getArtistImageUrl(artist)
		}))
	};
	for (const range of ranges) {
		history.tracks[range] = (data.tracks[range]?.items ?? []).map(
			track => ({
				id: track.id,
				name: track.name,
				url: track.external_urls.spotify,
				image: track.album.images[0]?.url ?? null,
				artists: track.artists.map(artist => artist.name).join(", "),
				year: getReleaseYear(track.album.release_date),
				album: {
					id:
						typeof track.album.id === "string"
							? track.album.id
							: null,
					name:
						typeof track.album.name === "string"
							? track.album.name
							: "",
					artists: Array.isArray(track.album.artists)
						? track.album.artists.flatMap(a =>
								typeof a?.name === "string" ? [a.name] : []
						  )
						: []
				}
			})
		);
		history.genres[range] = topGenres(data.artists[range]?.items ?? []);
	}
	const tracks = ranges.filter(range => !data.tracks[range]);
	const artists = ranges.filter(range => !data.artists[range]);
	if (tracks.length || artists.length)
		history.unavailable = { tracks, artists };
	return history;
}

// A retry can reach a different server instance. Keep the sections already shown.
export function mergeHistory(
	previous: ListeningHistory | null,
	next: ListeningHistory
): ListeningHistory {
	if (!previous || !next.unavailable) return next;
	const tracks = next.unavailable.tracks.filter(range =>
		previous.unavailable?.tracks.includes(range)
	);
	const artists = next.unavailable.artists.filter(range =>
		previous.unavailable?.artists.includes(range)
	);
	const merged = {
		...next,
		tracks: { ...next.tracks },
		genres: { ...next.genres },
		unavailable:
			tracks.length || artists.length ? { tracks, artists } : undefined
	};
	for (const range of next.unavailable.tracks)
		merged.tracks[range] = previous.tracks[range];
	for (const range of next.unavailable.artists)
		merged.genres[range] = previous.genres[range];
	if (next.unavailable.artists.includes("long"))
		merged.artists = previous.artists;
	return merged;
}
