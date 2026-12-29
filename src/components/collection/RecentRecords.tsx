import { useSyncExternalStore } from "react";
import {
	publicRecents,
	recentSnapshot,
	recentState,
	setRecent,
	subscribeRecent
} from "../../lib/recentRecords";
import { useLocale } from "../useLocale";
import { translator } from "../../lib/i18n";
import type { ShelfRecord } from "../../lib/shelfRecord";
import { copyPosition, formatName } from "../../lib/recordLabels";
import { RecordArt } from "./RecordArt";

export function RecentRecords({
	records,
	onOpen
}: {
	records: ShelfRecord[];
	onOpen: (r: ShelfRecord) => void;
}) {
	const locale = useLocale(),
		t = translator(locale);
	const snapshot = useSyncExternalStore(
		subscribeRecent,
		recentSnapshot,
		() => null
	);
	const { ids, transient } = recentState(snapshot);
	const recent = publicRecents(records, ids ?? []);
	return (
		<section
			id="rr-recent"
			className="rr-recent"
			aria-label={t("Recently viewed", "Viimati vaadatud")}
		>
			<div className="rr-recent-row">
				<p>
					{transient
						? t(
								"Browser storage is unavailable. This list lasts until you reload.",
								"Brauseri salvestusruumi ei saa kasutada. Nimekiri säilib lehe uuesti laadimiseni."
						  )
						: t(
								"Remember the last six records you open in this browser.",
								"Jäta selles brauseris meelde kuus viimati vaadatud plaati."
						  )}
				</p>
				<div>
					<button
						type="button"
						className="rr-remember"
						role="switch"
						aria-checked={!!ids}
						onClick={() => setRecent(ids ? null : [])}
					>
						<span aria-hidden="true" />
						{t("Remember records", "Jäta plaadid meelde")}
					</button>
					{ids && (
						<button
							type="button"
							className="rr-link-button"
							disabled={!ids.length}
							onClick={() => setRecent([])}
						>
							{t("Clear list", "Tühjenda nimekiri")}
						</button>
					)}
				</div>
			</div>
			{ids &&
				(!recent.length ? (
					<p role="status">
						{t(
							"Open a record to see it here.",
							"Ava mõni plaat ja see ilmub siia."
						)}
					</p>
				) : (
					<ul>
						{recent.map(record => (
							<li key={record.copyId}>
								<button
									type="button"
									onClick={() => onOpen(record)}
								>
									<RecordArt
										slot="selection"
										record={record}
									/>
									<span>
										<b>{record.title}</b>
										<span>
											{record.edition &&
												copyPosition(record, locale) +
													" · "}
											{record.artist} ·{" "}
											{formatName(record.format, locale)}
										</span>
									</span>
								</button>
							</li>
						))}
					</ul>
				))}
		</section>
	);
}
