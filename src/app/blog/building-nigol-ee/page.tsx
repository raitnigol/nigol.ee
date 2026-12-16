import { CopyLink } from "../../../components/CopyLink";
import { IntentLink } from "../../../components/IntentLink";
import { JsonLd } from "../../../components/JsonLd";
import { firstPost, postDate, postTime } from "../../../data/writing";
import { pageMetadata } from "../../../lib/metadata";
import { recordPath } from "../../../lib/recordPath";
import { SITE_URL } from "../../../lib/site";
import "../../../styles/writing.css";

const meta = pageMetadata(firstPost.title, firstPost.summary, firstPost.path);
export const metadata = {
	...meta,
	openGraph: {
		...meta.openGraph,
		type: "article",
		publishedTime: firstPost.published,
		modifiedTime: firstPost.updated,
		authors: [firstPost.author]
	}
};

export default function Post() {
	return (
		<div className="site-shell site-main">
			<JsonLd
				data={{
					"@context": "https://schema.org",
					"@type": "BlogPosting",
					headline: firstPost.title,
					datePublished: firstPost.published,
					dateModified: firstPost.updated,
					description: firstPost.summary,
					image: SITE_URL + "/blog.png",
					mainEntityOfPage: SITE_URL + firstPost.path,
					author: {
						"@type": "Person",
						"@id": SITE_URL + "/#rait-nigol",
						name: firstPost.author,
						url: SITE_URL + "/"
					}
				}}
			/>
			<article className="writing post">
				<nav aria-label="Article">
					<IntentLink href="/blog">Blog</IntentLink>
					<CopyLink
						href={firstPost.path}
						label="Copy link"
						className="focus-ring"
					/>
				</nav>
				<h1>{firstPost.title}</h1>
				<dl className="byline">
					<div>
						<dt>By</dt>
						<dd>{firstPost.author}</dd>
					</div>
					<div>
						<dt>Published</dt>
						<dd>
							<time dateTime={firstPost.published}>
								{postDate(firstPost.published)}{" "}
								<span>{postTime(firstPost.published)}</span>
							</time>
						</dd>
					</div>
					<div>
						<dt>Updated</dt>
						<dd>
							<time dateTime={firstPost.updated}>
								{postDate(firstPost.updated) !==
									postDate(firstPost.published) &&
									postDate(firstPost.updated) + " "}
								<span>{postTime(firstPost.updated)}</span>
							</time>
						</dd>
					</div>
				</dl>
				<div className="post-copy">
					<p>
						I own three copies of Lana Del Rey’s{" "}
						<em>
							Did you know that there’s a tunnel under Ocean Blvd
						</em>
						. Two on vinyl, one on CD. That gave me a small problem
						when I built the shelf on nigol.ee. If I added all three
						in one go, they could take up three of the four spots on
						the homepage.
					</p>
					<p>
						I could hide duplicates by album title, but then I’d
						have a collection that couldn’t tell me how many records
						I own.
					</p>
					<h2>One album, three copies</h2>
					<p>
						The{" "}
						<IntentLink href="/#shelf-heading">homepage</IntentLink>{" "}
						starts at the newest end of the shelf and works
						backwards until it finds four different albums with
						covers. It checks the artist as well as the title. A
						capital letter or a curly apostrophe won’t earn Lana a
						second spot.
					</p>
					<p>
						<IntentLink href="/physical-media?q=Ocean%20Blvd#collection">
							Search the shelf for Ocean Blvd
						</IntentLink>{" "}
						and you’ll see all three. This is where the smaller
						print on the sleeve matters.
					</p>
					<h2>Which pressing?</h2>
					<p>
						The black vinyl in the gatefold sleeve is{" "}
						<IntentLink
							href={recordPath(
								"c0a89f27-ceb6-476e-9031-cdfdfdbfdb67"
							)}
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
						. Each number identifies a different edition, so each
						gets a link of its own.
					</p>
					<p>
						For the CD, I still need to check the catalogue number
						on the case. Spotify can fill in the track list, but it
						can’t tell me which pressing I have. That’s why you’ll
						see a missing number when you{" "}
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
						If I bought a second copy of the black vinyl tomorrow,
						the{" "}
						<IntentLink href="/physical-media#collection-history">
							history graph
						</IntentLink>{" "}
						would go up by one. I’d have four copies, three editions
						and still just one album to show you on the homepage.
					</p>
				</div>
			</article>
		</div>
	);
}
