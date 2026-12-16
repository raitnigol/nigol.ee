import artistMetadata from "../../../data/generated/spotifyArtistsMeta.json";
import { JsonLd } from "../../components/JsonLd";
import PohhuSection from "../../components/PohhuSection";
import { pageMetadata } from "../../lib/metadata";
import { musicSchema } from "../../lib/musicSchema";
import "../../styles/music-modern.css";
import { isSpotifyArtistsMetaFile } from "../../lib/spotifyArtistMeta";

export const metadata = pageMetadata(
	"$.pohhu¥",
	"Music, physical releases and art shows from $.pohhu¥, a small independent creative collective in Tartu, Estonia.",
	"/music"
);

export default function MusicPage() {
	if (!isSpotifyArtistsMetaFile(artistMetadata)) {
		throw new Error("Invalid data/generated/spotifyArtistsMeta.json");
	}
	return (
		<div className="site-shell site-main">
			<JsonLd data={musicSchema} />
			<PohhuSection artistMeta={artistMetadata} />
		</div>
	);
}
