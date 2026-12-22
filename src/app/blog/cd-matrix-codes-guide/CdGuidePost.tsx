import { cdGuidePost } from "../../../data/writing";
import type { Locale } from "../../../lib/i18n";
import { articleMetadata, BlogArticle } from "../BlogArticle";
import { EnglishContent } from "./EnglishContent";
import { EstonianContent } from "./EstonianContent";
import "./guide.css";

export const getMetadata = (locale: Locale) =>
	articleMetadata(cdGuidePost, locale);

export function CdGuidePost({ locale }: { locale: Locale }) {
	return (
		<BlogArticle post={cdGuidePost} longRead locale={locale}>
			<div className="cd-guide">
				{locale === "et" ? <EstonianContent /> : <EnglishContent />}
			</div>
		</BlogArticle>
	);
}
