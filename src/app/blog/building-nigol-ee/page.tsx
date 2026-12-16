import { CopyLink } from "../../../components/CopyLink";
import { IntentLink } from "../../../components/IntentLink";
import { JsonLd } from "../../../components/JsonLd";
import { firstPost } from "../../../data/writing";
import { pageMetadata } from "../../../lib/metadata";
import { SITE_URL } from "../../../lib/site";
import "../../../styles/writing.css";

const meta = pageMetadata(firstPost.title, firstPost.summary, firstPost.path);
export const metadata = {
	...meta,
	openGraph: {
		...meta.openGraph,
		type: "article",
		publishedTime: firstPost.published,
		authors: ["Rait Nigol"]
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
					description: firstPost.summary,
					image: SITE_URL + "/blog.png",
					mainEntityOfPage: SITE_URL + firstPost.path,
					author: {
						"@type": "Person",
						"@id": SITE_URL + "/#rait-nigol",
						name: "Rait Nigol",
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
				<p className="byline">
					Rait Nigol{" "}
					<time dateTime={firstPost.published}>
						{firstPost.dateLabel}
					</time>
				</p>
				<div className="post-copy">
					<p>
						I own three copies of Lana Del Rey’s{" "}
						<em>
							Did you know that there’s a tunnel under Ocean Blvd
						</em>
						. Two on vinyl, one on CD. How many times should the
						album show up on my website?
					</p>
					<p>
						On the{" "}
						<IntentLink href="/#shelf-heading">homepage</IntentLink>
						, once. There’s only room for four covers. I’d rather
						show you three other albums than make you play spot the
						difference.
					</p>
					<p>
						On the{" "}
						<IntentLink href="/physical-media?q=Ocean%20Blvd#collection">
							shelf
						</IntentLink>
						, all three. If I send you a link to one of the vinyl
						pressings, you should be able to pick out that exact
						copy in a record shop.
					</p>
					<h2>Two numbers on the sleeve</h2>
					<p>
						The catalogue number on one pressing is{" "}
						<code>5553396</code>. On the other it’s{" "}
						<code>4859191</code>. Spotify can tell you which song
						I’m listening to. It can’t tell you which of those
						records is sitting in my room.
					</p>
					<p>
						So the site keeps track of the album, the edition and
						the individual copy separately. The album groups the
						covers on the homepage. Each edition gets a permanent
						link. The{" "}
						<IntentLink href="/physical-media#collection-history">
							history graph
						</IntentLink>{" "}
						counts every copy that’s on the public shelf.
					</p>
					<p>
						There’s still a lot of checking to do. As of 16
						December, I’ve confirmed 19 of the 155 copies down to
						the exact edition. For the rest, the next step involves
						turning a lot of CD cases over.
					</p>
					<p>
						<IntentLink href="/records/vinyl-lana-del-rey-did-you-know-that-theres-a-tunnel-under-ocean-blvd#editions">
							Compare the three copies
						</IntentLink>
					</p>
				</div>
			</article>
		</div>
	);
}
