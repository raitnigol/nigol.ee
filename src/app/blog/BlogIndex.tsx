import { IntentLink } from "../../components/IntentLink";
import { type Locale, translator } from "../../lib/i18n";
import { posts, postDate, postTime, postFor } from "../../data/writing";
import { pageMetadata } from "../../lib/metadata";
import "../../styles/writing.css";

export function getMetadata(locale: Locale) {
	const t = translator(locale);
	return pageMetadata(
		t("Blog by Rait Nigol", "Rait Nigoli blogi"),
		t(
			"Writing about building nigol.ee, music and collecting physical releases.",
			"Kirjutan sellest, kuidas ma nigol.ee-d ehitan, millist muusikat kuulan ja kuidas plaate kogun."
		),
		"/blog",
		locale
	);
}

export function BlogIndex({ locale }: { locale: Locale }) {
	const t = translator(locale);
	const entries = posts.map(post => postFor(post, locale));
	return (
		<div className="site-shell site-main blog-shell">
			<section className="writing blog-index">
				<p className="shell-path" aria-hidden="true">
					$ ls ~/blog
				</p>
				<h1>{t("Blog", "Blogi")}</h1>
				{entries.map(post => (
					<article key={post.path}>
						<time dateTime={post.published}>
							{postDate(post.published, locale)}
							<span>{postTime(post.published, locale)}</span>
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
