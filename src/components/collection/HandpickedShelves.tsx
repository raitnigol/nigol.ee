import { localPath, translator, type Locale } from "../../lib/i18n";
import { publicShelves } from "../../lib/handpicked";
import type { PublishedRecord } from "../../lib/publishedRecord";
import { RecordArt } from "./RecordArt";

export function HandpickedShelves({
	records,
	locale
}: {
	records: PublishedRecord[];
	locale: Locale;
}) {
	const t = translator(locale);
	const shelves = publicShelves(records, locale);
	if (!shelves.length) return null;
	return (
		<section
			className="rr-section"
			id="selections"
			aria-labelledby="shelves-title"
		>
			<h2 className="rr-heading" id="shelves-title">
				{t("Handpicked shelves", "Valik mu riiulitelt")}
			</h2>
			<div className="rr-picks">
				{shelves.map(s => (
					<a href={localPath(s.path, locale)} key={s.slug}>
						<span className="pick-fan">
							{s.records.slice(0, 3).map(r => (
								<RecordArt
									key={r.id}
									record={{ image: r.image }}
									slot="selection"
								/>
							))}
						</span>
						<span>
							<strong>{s.name}</strong>
							<span className="pick-count">
								{s.count} <span aria-hidden="true">→</span>
							</span>
						</span>
					</a>
				))}
			</div>
		</section>
	);
}
