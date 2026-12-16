import { publicShelves } from "../../lib/handpicked";
import type { PublishedRecord } from "../../lib/publishedRecord";
import { RecordArt } from "./RecordArt";

export function HandpickedShelves({ records }: { records: PublishedRecord[] }) {
	const shelves = publicShelves(records);
	if (!shelves.length) return null;
	return (
		<section
			className="rr-section"
			id="selections"
			aria-labelledby="shelves-title"
		>
			<h2 className="rr-heading" id="shelves-title">
				Handpicked shelves
			</h2>
			<div className="rr-picks">
				{shelves.map(s => (
					<a href={s.path} key={s.slug}>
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
