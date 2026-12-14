import { DigitalArtGallery } from "../../components/art/DigitalArtGallery";
import { digitalArt } from "../../data/digitalArt";
import { pageMetadata } from "../../lib/metadata";
import { SITE_URL } from "../../lib/site";
import "../../styles/digital-art.css";

const featured = digitalArt[0];
const meta = pageMetadata(
	"Digital art by Rait Nigol",
	featured?.alt ?? "Digital artwork by Rait Nigol.",
	"/digital-art"
);
const images = featured && [
	{
		url: new URL(featured.image.src, SITE_URL).href,
		width: featured.image.width,
		height: featured.image.height,
		alt: featured.alt
	}
];

export const metadata = images
	? {
			...meta,
			openGraph: { ...meta.openGraph, images },
			twitter: { ...meta.twitter, images }
	  }
	: meta;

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
		</div>
	);
}
