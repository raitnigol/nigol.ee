import type { ReactNode } from "react";
import type { Metadata } from "next";
import { CopyLink } from "../../components/CopyLink";
import { IntentLink } from "../../components/IntentLink";
import { JsonLd } from "../../components/JsonLd";
import { postDate, postTime, type posts } from "../../data/writing";
import { pageMetadata } from "../../lib/metadata";
import { SITE_URL } from "../../lib/site";
import { ReadingProgress } from "./ReadingProgress";
import "../../styles/writing.css";
import "../../styles/print.css";

type Post = (typeof posts)[number] & { updated?: string };

export function articleMetadata(post: Post): Metadata {
	const meta = pageMetadata(post.title, post.summary, post.path);
	return {
		...meta,
		authors: [{ name: post.author, url: SITE_URL + "/" }],
		openGraph: {
			...meta.openGraph,
			type: "article",
			publishedTime: post.published,
			modifiedTime: post.updated,
			authors: [post.author]
		}
	};
}

export function BlogArticle({
	post,
	longRead,
	children
}: {
	post: Post;
	longRead?: boolean;
	children: ReactNode;
}) {
	return (
		<div className="site-shell site-main">
			<JsonLd
				data={{
					"@context": "https://schema.org",
					"@type": "BlogPosting",
					headline: post.title,
					datePublished: post.published,
					dateModified: post.updated,
					description: post.summary,
					image: SITE_URL + post.image,
					mainEntityOfPage: SITE_URL + post.path,
					author: {
						"@type": "Person",
						"@id": SITE_URL + "/#rait-nigol",
						name: post.author,
						url: SITE_URL + "/"
					}
				}}
			/>
			<article className="writing post">
				{longRead && <ReadingProgress />}
				<nav aria-label="Article">
					<IntentLink href="/blog">Blog</IntentLink>
					<CopyLink
						href={post.path}
						label="Copy link"
						className="focus-ring"
					/>
				</nav>
				<h1>{post.title}</h1>
				<dl className="byline">
					<div>
						<dt>By</dt>
						<dd>{post.author}</dd>
					</div>
					<div>
						<dt>Published</dt>
						<dd>
							<time dateTime={post.published}>
								{postDate(post.published)}{" "}
								<span>{postTime(post.published)}</span>
							</time>
						</dd>
					</div>
					{post.updated && (
						<div>
							<dt>Updated</dt>
							<dd>
								<time dateTime={post.updated}>
									{postDate(post.updated) !==
										postDate(post.published) &&
										postDate(post.updated) + " "}
									<span>{postTime(post.updated)}</span>
								</time>
							</dd>
						</div>
					)}
				</dl>
				<div className="post-copy">{children}</div>
				<p className="print-origin">{SITE_URL + post.path}</p>
			</article>
		</div>
	);
}
