import { IntentLink } from "../../components/IntentLink";
import { pageMetadata } from "../../lib/metadata";
import { Walkthrough } from "./Walkthrough";
import "../../styles/network.css";

export const metadata = pageMetadata(
	"One visit to nigol.ee",
	"Follow a request through DNS, HTTPS and the CDN. See why my profile can appear before the record covers.",
	"/network"
);

export default function Network() {
	return (
		<article className="site-shell site-main network">
			<header>
				<p className="network-command">$ cat network.txt</p>
				<h1>
					One visit to nigol<span>.ee</span>
				</h1>
				<p>Why can you read my profile before you see the records?</p>
			</header>
			<Walkthrough />
			<section
				className="network-notes"
				aria-labelledby="evidence-heading"
			>
				<div>
					<h2 id="evidence-heading">What I checked</h2>
					<p>
						On <time dateTime="2026-12-18">18 December 2026</time>,
						I checked the redirect, homepage and collection
						responses separately. The DNS and TLS diagrams
						illustrate the process. This page doesn’t measure your
						connection.
					</p>
					<p>
						The collection response carried{" "}
						<code>private, no-store</code>. The site can still reuse
						the published catalogue on the server for 60 seconds.
					</p>
					<IntentLink
						className="focus-ring"
						href="/blog/what-happens-when-you-type-nigol-ee"
					>
						Read the full article →
					</IntentLink>
				</div>
				<div>
					<h2>Check the details</h2>
					<ul>
						<li>
							<a href="https://www.iana.org/domains/root/db/ee.html">
								IANA’s .ee delegation
							</a>
						</li>
						<li>
							<a href="https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work">
								How browsers work
							</a>
						</li>
						<li>
							<a href="https://vercel.com/docs/headers/response-headers#x-vercel-cache">
								Vercel cache headers
							</a>
						</li>
						<li>
							<a href="https://github.com/raitnigol/nigol.ee/blob/a0b9946753685b87a01edc8a684a2abdd4ebd7d8/src/components/HomeShelf.tsx">
								Shelf loading code
							</a>
						</li>
						<li>
							<IntentLink href="/colophon">
								Site build and checks
							</IntentLink>
						</li>
					</ul>
				</div>
			</section>
		</article>
	);
}
