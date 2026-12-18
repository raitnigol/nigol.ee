import { IntentLink } from "../../../components/IntentLink";
import { firstPost } from "../../../data/writing";
import { recordPath } from "../../../lib/recordPath";
import { BlogArticle, articleMetadata } from "../BlogArticle";

export const metadata = articleMetadata(firstPost);

export default function Post() {
	return (
		<BlogArticle post={firstPost}>
			<p>
				I own three copies of Lana Del Rey’s{" "}
				<em>Did you know that there’s a tunnel under Ocean Blvd</em>.
				Two on vinyl, one on CD. That gave me a small problem when I
				built the shelf on nigol.ee. If I added all three in one go,
				they could take up three of the four spots on the homepage.
			</p>
			<p>
				I could hide duplicates by album title, but then I’d have a
				collection that couldn’t tell me how many records I own.
			</p>
			<h2>One album, three copies</h2>
			<p>
				The <IntentLink href="/#shelf-heading">homepage</IntentLink>{" "}
				starts at the newest end of the shelf and works backwards until
				it finds four different albums with covers. It checks the artist
				as well as the title. A capital letter or a curly apostrophe
				won’t earn Lana a second spot.
			</p>
			<p>
				<IntentLink href="/physical-media?q=Ocean%20Blvd#collection">
					Search the shelf for Ocean Blvd
				</IntentLink>{" "}
				and you’ll see all three. This is where the smaller print on the
				sleeve matters.
			</p>
			<h2>Which pressing?</h2>
			<p>
				The black vinyl in the gatefold sleeve is{" "}
				<IntentLink
					href={recordPath("c0a89f27-ceb6-476e-9031-cdfdfdbfdb67")}
				>
					<code>4859191</code>
				</IntentLink>
				. The vinyl copy that means the most to me is{" "}
				<IntentLink
					href={recordPath(
						"vinyl-lana-del-rey-did-you-know-that-theres-a-tunnel-under-ocean-blvd"
					)}
				>
					<code>5553396</code>
				</IntentLink>
				. Each number identifies a different edition, so each gets a
				link of its own.
			</p>
			<p>
				For the CD, I still need to check the catalogue number on the
				case. Spotify can fill in the track list, but it can’t tell me
				which pressing I have. That’s why you’ll see a missing number
				when you{" "}
				<IntentLink
					href={
						recordPath(
							"vinyl-lana-del-rey-did-you-know-that-theres-a-tunnel-under-ocean-blvd"
						) + "#editions"
					}
				>
					compare the editions
				</IntentLink>
				.
			</p>
			<p>
				If I bought a second copy of the black vinyl tomorrow, the{" "}
				<IntentLink href="/physical-media#collection-history">
					history graph
				</IntentLink>{" "}
				would go up by one. I’d have four copies, three editions and
				still just one album to show you on the homepage.
			</p>
		</BlogArticle>
	);
}
