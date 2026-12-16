import { Poem } from "../../components/Poem";
import { DigitalArtGallery } from "../../components/art/DigitalArtGallery";
import { digitalArt } from "../../data/digitalArt";
import { pageMetadata } from "../../lib/metadata";
import "../../styles/digital-art.css";

const featured = digitalArt[0];
export const metadata = pageMetadata(
	"Digital art by Rait Nigol",
	"Explore Rait Nigol’s digital artwork, zoom in on details, sample colours and read his poetry.",
	"/digital-art"
);

export default function DigitalArtPage() {
	return (
		<div className="site-shell site-main digital-art">
			{featured ? (
				<DigitalArtGallery artworks={digitalArt} />
			) : (
				<>
					<h1>Digital art</h1>
					<p>No images yet.</p>
				</>
			)}
			<Poem />
		</div>
	);
}
