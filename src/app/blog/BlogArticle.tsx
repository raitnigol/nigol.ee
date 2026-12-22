import type { ReactNode } from "react";
import type { Metadata } from "next";
import { CopyLink } from "../../components/CopyLink";
import { IntentLink } from "../../components/IntentLink";
import { JsonLd } from "../../components/JsonLd";
import { postDate, postTime, postFor, type Post } from "../../data/writing";
import { localPath, translator, type Locale } from "../../lib/i18n";
import { pageMetadata } from "../../lib/metadata";
import { SITE_URL } from "../../lib/site";
import { ReadingProgress } from "./ReadingProgress";
import "../../styles/writing.css";
import "../../styles/print.css";

export function articleMetadata(source: Post, locale: Locale): Metadata {
	const post = postFor(source, locale);
	const meta = pageMetadata(post.title, post.summary, post.path, locale);
	return {
		...meta,
		authors: [
			{ name: post.author, url: SITE_URL + localPath("/", locale) }
		],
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
	post: source,
	locale,
	longRead,
	children
}: {
	post: Post;
	locale: Locale;
	longRead?: boolean;
	children: ReactNode;
}) {
	const post = postFor(source, locale);
	const t = translator(locale);
	const url = SITE_URL + localPath(post.path, locale);
	return (
		<div className="site-shell site-main blog-shell">
			<JsonLd
				data={{
					"@context": "https://schema.org",
					"@type": "BlogPosting",
					headline: post.title,
					inLanguage: locale,
					datePublished: post.published,
					dateModified: post.updated,
					description: post.summary,
					image:
						SITE_URL + (locale === "et" ? "/et" : "") + post.image,
					mainEntityOfPage: url,
					author: {
						"@type": "Person",
						"@id": SITE_URL + "/#rait-nigol",
						name: post.author,
						url: SITE_URL + localPath("/", locale)
					}
				}}
			/>
			<article className="writing post">
				{longRead && (
					<ReadingProgress
						label={t("Reading progress", "Lugemise edenemine")}
					/>
				)}
				<nav aria-label={t("Article", "Blogipostitus")}>
					<IntentLink href="/blog">{t("Blog", "Blogi")}</IntentLink>
					<CopyLink
						href={post.path}
						label={t("Copy link", "Kopeeri link")}
						className="focus-ring"
					/>
				</nav>
				<h1>{post.title}</h1>
				<dl className="byline">
					<div>
						<dt>{t("By", "Autor")}</dt>
						<dd>{post.author}</dd>
					</div>
					<div>
						<dt>{t("Published", "Avaldatud")}</dt>
						<dd>
							<time dateTime={post.published}>
								{postDate(post.published, locale)}{" "}
								<span>{postTime(post.published, locale)}</span>
							</time>
						</dd>
					</div>
					{post.updated && (
						<div>
							<dt>{t("Updated", "Muudetud")}</dt>
							<dd>
								<time dateTime={post.updated}>
									{postDate(post.updated, locale) !==
										postDate(post.published, locale) &&
										postDate(post.updated, locale) + " "}
									<span>
										{postTime(post.updated, locale)}
									</span>
								</time>
							</dd>
						</div>
					)}
				</dl>
				<div className="post-copy">{children}</div>
				<p className="print-origin">{url}</p>
			</article>
		</div>
	);
}
