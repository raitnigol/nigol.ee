import { IntentLink } from "../../components/IntentLink";
import { posts, postDate, postTime } from "../../data/writing";
import { pageMetadata } from "../../lib/metadata";
import "../../styles/writing.css";

export const metadata = pageMetadata(
	"Blog by Rait Nigol",
	"Writing about building nigol.ee, music and collecting physical releases.",
	"/blog"
);

export default function BlogPage() {
	return (
		<div className="site-shell site-main">
			<section className="writing blog-index">
				<p className="shell-path" aria-hidden="true">
					$ ls ~/blog
				</p>
				<h1>Blog</h1>
				{posts.map(post => (
					<article key={post.path}>
						<time dateTime={post.published}>
							{postDate(post.published)}
							<span>{postTime(post.published)}</span>
						</time>
						<div>
							<h2>
								<IntentLink href={post.path}>
									{post.title}
								</IntentLink>
							</h2>
							<p>{post.summary}</p>
						</div>
					</article>
				))}
			</section>
		</div>
	);
}
