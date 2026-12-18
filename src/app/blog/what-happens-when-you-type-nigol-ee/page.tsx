import { IntentLink } from "../../../components/IntentLink";
import { firstPost, networkPost } from "../../../data/writing";
import { SITE_SOURCE_URL } from "../../../lib/site";
import { articleMetadata, BlogArticle } from "../BlogArticle";

export const metadata = articleMetadata(networkPost);

// Keep code references reproducible as the homepage changes.
const source =
	SITE_SOURCE_URL + "/blob/a0b9946753685b87a01edc8a684a2abdd4ebd7d8/src/";

export default function NetworkPost() {
	return (
		<BlogArticle post={networkPost} longRead>
			<p>
				If you open the page source for my homepage and search for
				“Latest on my shelf”, you’ll find it. Pick an album under that
				heading and search for its title. Chances are you won’t find it
				anywhere in the file.
			</p>
			<p>
				That’s a useful way to take this site apart. Where did the album
				come from, and how much of the page would still work if the
				shelf went down?
			</p>
			<p>
				<IntentLink href="/network">
					Follow a visit step by step →
				</IntentLink>
			</p>
			<h2>Who added the www?</h2>
			<p>
				Say you open <code>https://nigol.ee/</code> in a fresh browser.
				Before asking for a page, the browser needs an address for{" "}
				<code>nigol.ee</code>. A DNS resolver can often answer from its
				cache. If it has to start from scratch, it can ask a root server
				where to find the servers for <code>.ee</code>, ask those where
				to find the ones for <code>nigol.ee</code>, and follow the
				answer to an IP address.
			</p>
			<p>
				So why does the address bar end up saying{" "}
				<code>www.nigol.ee</code>? I checked both addresses separately.
				These are the parts of the responses that give it away.
			</p>
			<figure className="post-trace">
				<figcaption>Selected HTTP responses · 18 Dec 2026</figcaption>
				<dl>
					<div>
						<dt>GET nigol.ee/</dt>
						<dd>308 Permanent Redirect</dd>
					</div>
					<div>
						<dt>Location</dt>
						<dd>https://www.nigol.ee/</dd>
					</div>
					<div>
						<dt>GET www.nigol.ee/</dt>
						<dd>200 OK · HTML</dd>
					</div>
					<div>
						<dt>x-vercel-cache</dt>
						<dd>HIT</dd>
					</div>
				</dl>
			</figure>
			<p>
				The <code>308</code> is an HTTP redirect. The browser reads the
				new address from the <code>Location</code> header and requests
				that URL. A DNS alias on its own would leave the original name
				in the address bar.
			</p>
			<p>
				There’s a reason I care about the certificate on the short name
				even though it only sends you somewhere else. For that first
				HTTPS request, the browser has to set up a secure connection
				using TLS and check that the server can prove its identity for{" "}
				<code>nigol.ee</code>. If that check fails, you can get a
				certificate warning before the browser ever sees my redirect. A
				perfectly good certificate for <code>www.nigol.ee</code> alone
				wouldn’t help.
			</p>
			<h2>My name is already in the HTML</h2>
			<p>
				Vercel serves this site through its content delivery network. In
				the example above, <code>HIT</code> means Vercel had a cached
				response for the homepage. Next.js builds the HTML when I deploy
				the site. It already contains the heading with my name, the
				links to my profiles and four empty spaces for album covers.
			</p>
			<p>
				The browser can start turning that HTML into a tree of elements
				as the bytes arrive. It uses the stylesheets to work out how
				much space the elements need and where to draw them. There’s
				enough information to put my name on screen while the records
				are still missing.
			</p>
			<h2>The 400 pixels that matter</h2>
			<p>
				On a phone, you might read the introduction and leave through
				one of my links without ever getting close to the shelf. I’d
				rather save you the trip to the catalogue in that case.
			</p>
			<p>
				Once the JavaScript runs, an <code>IntersectionObserver</code>{" "}
				watches the shelf section. In{" "}
				<a href={source + "components/HomeShelf.tsx"}>HomeShelf.tsx</a>{" "}
				I’ve set <code>rootMargin</code> to <code>400px</code>. That
				gives the browser a head start. The section can still be 400
				pixels below the bottom of the window when the request goes out.
				On a tall monitor it might qualify immediately.
			</p>
			<p>
				The response from{" "}
				<a href="/api/collection-preview">
					<code>/api/collection-preview</code>
				</a>{" "}
				contains the format counts and up to four album entries. Each
				entry includes an image address. The browser still has to fetch
				or reuse the actual artwork. If you see the titles but one cover
				is missing, I’d look at that image request first.
			</p>
			<h2>Two different things get cached</h2>
			<p>
				The preview response carries{" "}
				<code>Cache-Control: private, no-store</code>. That tells HTTP
				caches, including the browser’s, to leave this response out of
				storage. The server can still reuse the{" "}
				<a href={source + "lib/publishedCollection.ts"}>
					published catalogue
				</a>{" "}
				for up to a minute when it prepares the answer.
			</p>
			<p>
				Why make that distinction? Suppose I take a record off the
				public shelf. If the homepage kept its own cached list of four
				albums, it could keep showing a cover after the catalogue had
				already dropped it. Instead, the server picks the covers from
				the same list it uses for the collection. An open tab can still
				show an old cover until it asks again.
			</p>
			<p>
				One other decision happens on the server. My{" "}
				<IntentLink href={firstPost.path}>
					three copies of the same album
				</IntentLink>{" "}
				can add three to the count and only take up one space on the
				homepage. I count the copies first, then pick covers from
				distinct albums.
			</p>
			<h2>Try it with the shelf unplugged</h2>
			<p>
				Open the <IntentLink href="/">homepage</IntentLink> with your
				browser’s developer tools open. In the Network panel, filter for{" "}
				<code>collection-preview</code>. Reload and scroll towards the
				shelf. Open the response and compare its <code>covers</code>{" "}
				array with the records on screen.
			</p>
			<p>
				If your browser supports request blocking, block that one URL
				and reload. You should still see the profile and be able to
				follow the links. The shelf gets a “Try again” button. Unblock
				the request and press it. The covers should come back without a
				second request for the homepage itself.
			</p>
			<p>
				That’s the test I want this page to pass. If you came here
				looking for my GitHub, a problem with my record collection
				shouldn’t get in your way.
			</p>
			<section className="post-sources" aria-labelledby="sources">
				<h2 id="sources">Sources and code</h2>
				<ul>
					<li>
						<a href="https://www.cloudflare.com/learning/dns/what-is-dns/">
							Cloudflare · DNS resolution
						</a>
					</li>
					<li>
						<a href="https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Transport_Layer_Security">
							MDN · TLS and server authentication
						</a>
					</li>
					<li>
						<a href="https://www.rfc-editor.org/rfc/rfc9110.html#section-15.4.9">
							RFC 9110 §15.4.9 · 308 Permanent Redirect
						</a>
					</li>
					<li>
						<a href="https://vercel.com/docs/cdn">
							Vercel · How the CDN serves requests
						</a>
					</li>
					<li>
						<a href="https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work">
							MDN · How browsers render a page
						</a>
					</li>
					<li>
						<a href="https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API">
							MDN · Intersection Observer
						</a>
					</li>
					<li>
						<a href="https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control">
							MDN · Cache-Control
						</a>
					</li>
					<li>
						<a href={source + "lib/collectionPreview.ts"}>
							nigol.ee · How the four covers are chosen
						</a>
					</li>
				</ul>
			</section>
		</BlogArticle>
	);
}
