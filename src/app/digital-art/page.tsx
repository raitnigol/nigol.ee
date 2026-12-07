import { DigitalArtGallery } from "../../components/art/DigitalArtGallery";
import { digitalArt } from "../../data/digitalArt";
import { pageMetadata } from "../../lib/metadata";
import "../../styles/digital-art.css";

export const metadata = pageMetadata(
	"Digital art",
	"Digital artwork by Rait Nigol.",
	"/digital-art"
);

export default function DigitalArtPage() {
	return (
		<div className="site-shell site-main">
			<section
				className="digital-art"
				aria-labelledby="digital-art-title"
			>
				<header className="digital-art__header">
					<h1 id="digital-art-title">Digital art</h1>
				</header>

				{digitalArt.length === 0 ? (
					<p className="digital-art__empty">No images yet.</p>
				) : (
					<DigitalArtGallery artworks={digitalArt} />
				)}
			</section>
		</div>
	);
}
