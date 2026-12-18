import formatDistanceToNow from "date-fns/formatDistanceToNow";
import et from "date-fns/locale/et";
import type { Locale } from "./i18n";

export function getReleaseYear(releaseDate?: string): string | null {
	if (!releaseDate) return null;
	const year = releaseDate.slice(0, 4);
	return /^\d{4}$/.test(year) ? year : null;
}

export function formatPlayedAt(
	playedAt: string,
	locale: Locale = "en"
): string {
	return formatDistanceToNow(new Date(playedAt), {
		addSuffix: true,
		locale: locale === "et" ? et : undefined
	});
}

export function getArtistImageUrl(
	artist: SpotifyApi.ArtistObjectFull | null | undefined
): string | null {
	const images = artist?.images;
	if (!images?.length) return null;
	return images[1]?.url ?? images[0]?.url ?? images.at(-1)?.url ?? null;
}
