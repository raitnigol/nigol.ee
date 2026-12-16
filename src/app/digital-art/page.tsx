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
			<article className="art-poem" aria-label="Poem by Rait Nigol">
				<p>
					Tell your mother you love her
					<br />
					while her voice is still close enough to answer.
				</p>
				<p>
					She gave you more than she had,
					<br />
					carried you through days you were too young to understand,
					<br />
					and looked at you
					<br />
					with the quiet grace of someone
					<br />
					who had already suffered,
					<br />
					yet still chose love.
				</p>
				<p>
					Because one day, without warning,
					<br />
					you may search for those eyes
					<br />
					and find only the memory of them looking back.
				</p>
				<p>
					And when she is no longer here to hold you,
					<br />
					may you feel her still &mdash;
					<br />
					somewhere beyond the clouds,
					<br />
					watching over the life
					<br />
					she gave everything to protect.
				</p>
			</article>
		</div>
	);
}
