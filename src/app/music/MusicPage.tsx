import { translator, type Locale } from "../../lib/i18n";
import artistMetadata from "../../../data/generated/spotifyArtistsMeta.json";
import { JsonLd } from "../../components/JsonLd";
import PohhuSection from "../../components/PohhuSection";
import { pageMetadata } from "../../lib/metadata";
import { musicSchemaFor } from "../../lib/musicSchema";
import "../../styles/music-modern.css";
import { isSpotifyArtistsMetaFile } from "../../lib/spotifyArtistMeta";

export function pageMeta(locale: Locale) {
	const t = translator(locale);
	return pageMetadata(
		"$.pohhu¥",
		t(
			"Music, physical releases and art shows from $.pohhu¥, a small independent creative collective in Tartu, Estonia.",
			"Tartu sõltumatu loomekollektiivi $.pohhu¥ muusika, helikandjad ja kunstinäitused."
		),
		"/music",
		locale
	);
}

export function MusicPage({ locale }: { locale: Locale }) {
	if (!isSpotifyArtistsMetaFile(artistMetadata)) {
		throw new Error("Invalid data/generated/spotifyArtistsMeta.json");
	}
	return (
		<div className="site-shell site-main">
			<JsonLd data={musicSchemaFor(locale)} />
			<PohhuSection locale={locale} artistMeta={artistMetadata} />
		</div>
	);
}
