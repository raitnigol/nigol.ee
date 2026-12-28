import { ArrowUpRightIcon } from "@heroicons/react/16/solid";
import type { Locale } from "../../lib/i18n";
import { translator } from "../../lib/i18n";
import {
	dateLabel,
	shelfSummary,
	yearbookLink,
	type Edition
} from "../../lib/yearbook";

export function Shelf({ book, locale }: { book: Edition; locale: Locale }) {
	const snapshot = shelfSummary(book);
	if (!snapshot) return null;
	const { from, through, point, total, net } = snapshot;
	const t = translator(locale);
	const cd = (100 * point.cd) / (total || 1);
	const vinyl = (100 * point.vinyl) / (total || 1);
	const date = (day: string) => dateLabel(day, locale);
	const label =
		net === null
			? t("First count", "Esimene loendus")
			: t("The shelf", "Plaadiriiul");
	return (
		<section
			className="yb-row yb-shelf"
			id="shelf"
			aria-labelledby="yb-shelf-heading"
		>
			<div className="yb-heading">
				<p className="yb-label">
					{date(from)}
					{from !== through && " – " + date(through)}
				</p>
				<h2 id="yb-shelf-heading">{label}</h2>
				<a
					href={yearbookLink(
						book,
						"/physical-media#collection-history",
						locale
					)}
				>
					{book.status === "draft" ? (
						<>
							{t(
								"Collection history on nigol.ee",
								"Plaadikogu ajalugu lehel nigol.ee"
							)}{" "}
							<ArrowUpRightIcon className="yb-arrow" />
						</>
					) : (
						<>
							{t("Collection history", "Plaadikogu ajalugu")}{" "}
							<span aria-hidden="true">→</span>
						</>
					)}
				</a>
			</div>
			<div>
				<div className="yb-totals">
					<div>
						<b>{total}</b>{" "}
						{t(
							total === 1 ? "record" : "records",
							total === 1 ? "plaat" : "plaati"
						)}
					</div>
					<span>
						{net === null
							? t("Counted on ", "Loetud ") + date(from)
							: t("Net change ", "Muutus ") +
							  (net > 0 ? "+" : "") +
							  net}
					</span>
				</div>
				{total > 0 && (
					<svg
						className="yb-spines"
						width="100%"
						height="58"
						aria-hidden="true"
					>
						<defs>
							<pattern
								id="yb-lines"
								x="0"
								y="0"
								width={1 / total}
								height="1"
								viewBox="0 0 10 1"
								preserveAspectRatio="none"
							>
								<rect
									x="0"
									y="0"
									width="2.4"
									height="1"
									fill="#000"
								/>
							</pattern>
						</defs>
						<rect
							width={cd + "%"}
							height="100%"
							fill="var(--mint)"
						/>
						<rect
							x={cd + "%"}
							width={vinyl + "%"}
							height="100%"
							fill="var(--blue)"
						/>
						<rect
							x={cd + vinyl + "%"}
							width={(100 * point.mixed) / total + "%"}
							height="100%"
							fill="var(--pink)"
						/>
						{total <= 500 && (
							<rect
								width="100%"
								height="100%"
								fill="url(#yb-lines)"
							/>
						)}
					</svg>
				)}
				<div className="yb-key">
					<span>
						{point.cd}{" "}
						{t(
							point.cd === 1 ? "CD" : "CDs",
							point.cd === 1 ? "CD" : "CD-d"
						)}
					</span>
					<span>
						{point.vinyl}{" "}
						{t(
							point.vinyl === 1
								? "vinyl record"
								: "vinyl records",
							point.vinyl === 1 ? "vinüül" : "vinüüli"
						)}
					</span>
					{point.mixed > 0 && (
						<span>
							{point.mixed}{" "}
							{t(
								point.mixed === 1 ? "mixed set" : "mixed sets",
								point.mixed === 1 ? "komplekt" : "komplekti"
							)}
						</span>
					)}
				</div>
			</div>
		</section>
	);
}
