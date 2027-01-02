"use client";

import { useInView } from "react-intersection-observer";
import useSWR from "swr";
import { previewSize, type CollectionPreview } from "../lib/collectionPreview";
import { type Locale, translator } from "../lib/i18n";
import { shelfHeading, shelfRetry } from "../lib/homeTerminal";
import { shelfCommand } from "../lib/terminalCommands";
import { unit } from "./collection/collectionLabels";
import { recordPath } from "../lib/recordPath";
import { RecordArt } from "./collection/RecordArt";
import { IntentLink } from "./IntentLink";

async function fetchPreview(url: string): Promise<CollectionPreview> {
	const response = await fetch(url, { signal: AbortSignal.timeout(16000) });
	if (!response.ok) throw new Error("Collection unavailable");
	return response.json();
}

export function HomeShelf({ locale }: { locale: Locale }) {
	const t = translator(locale);
	const historyLabel = t("Collection history", "Plaadikogu ajalugu");
	const { ref, inView } = useInView({
		rootMargin: "400px",
		fallbackInView: true
	});
	const { data, error, mutate } = useSWR(
		inView ? "/api/collection-preview" : null,
		fetchPreview,
		{
			keepPreviousData: true,
			refreshInterval: 60000,
			shouldRetryOnError: false
		}
	);
	const { covers, counts } = error ? {} : data ?? {};

	return (
		<section
			className="home-section home-shelf"
			ref={ref}
			aria-labelledby="shelf-heading"
		>
			<div className="home-section__heading">
				<h2 id="shelf-heading">{shelfHeading(locale)}</h2>
				<p className="home-command" aria-hidden="true">
					<b>$</b> {shelfCommand}
				</p>
				{counts && (
					<nav
						className="home-shelf__counts"
						aria-label={t(
							"Collection by format",
							"Kogu formaadi järgi"
						)}
					>
						{(["cd", "vinyl", "mixed"] as const).map(format => {
							const amount = counts[format];
							if (format === "mixed" && !amount) return null;
							return (
								<IntentLink
									className="focus-ring"
									href={`/physical-media?format=${format}#collection`}
									key={format}
								>
									<strong>{amount}</strong>{" "}
									{unit(format, amount, locale)}
								</IntentLink>
							);
						})}
						<IntentLink
							className="focus-ring shelf-log"
							href="/physical-media#collection-history"
							aria-label={historyLabel}
						>
							<span className="shelf-log__full">
								{historyLabel}
							</span>
							<span className="shelf-log__short">
								{t("History", "Ajalugu")}
							</span>
							<span aria-hidden="true">→</span>
						</IntentLink>
					</nav>
				)}
			</div>
			{error ? (
				<p role="status">
					{t(
						"Couldn’t load the shelf.",
						"Riiuli laadimine ebaõnnestus."
					)}{" "}
					<button
						type="button"
						className="focus-ring"
						onClick={() => void mutate()}
					>
						{shelfRetry(locale)}
					</button>
				</p>
			) : covers?.length === 0 ? (
				<p>
					{t(
						"No covers to show yet.",
						"Plaadikaasi pole veel näidata."
					)}
				</p>
			) : (
				<ul className="home-shelf__covers" aria-busy={!covers}>
					{covers
						? covers.map(record => (
								<li key={record.id}>
									<IntentLink
										className="focus-ring"
										href={recordPath(record)}
									>
										<RecordArt
											record={record}
											slot="preview"
										/>
										<strong>{record.title}</strong>
										<span>
											{record.artist}{" "}
											<span className="sr-only">
												{unit(record.format, 1, locale)}
											</span>
										</span>
									</IntentLink>
								</li>
						  ))
						: Array.from({ length: previewSize }, (_, index) => (
								<li
									className="home-shelf__placeholder"
									key={index}
									aria-hidden="true"
								/>
						  ))}
				</ul>
			)}
		</section>
	);
}
