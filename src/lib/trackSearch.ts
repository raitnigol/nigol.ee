import type { Locale } from "./i18n";

// Shared by the shelf and Ctrl+K. Keep all other pressing data on the server.
export type Song = readonly [position: string, title: string];
export type SongIndex = ReadonlyMap<string, readonly Song[]>;

export function songLink(path: string, song?: Song) {
	return positionLink(path, song?.[0]);
}

export function positionLink(path: string, position?: string) {
	return position
		? path + "?track=" + encodeURIComponent(position) + "#tracklist"
		: path;
}

export function songLabel([position, title]: Song, locale: Locale) {
	return (locale === "et" ? "Lugu " : "Track ") + position + " · " + title;
}
