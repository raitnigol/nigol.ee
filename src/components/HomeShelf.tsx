"use client";

import { useInView } from "react-intersection-observer";
import useSWR from "swr";
import { previewSize, type CollectionPreview } from "../lib/collectionPreview";
import { formatNames, recordPath } from "../lib/recordPath";
import { RecordArt } from "./collection/RecordArt";
import { IntentLink } from "./IntentLink";

async function fetchPreview(url: string): Promise<CollectionPreview> {
	const response = await fetch(url, { signal: AbortSignal.timeout(16000) });
	if (!response.ok) throw new Error("Collection unavailable");
	return response.json();
}

export function HomeShelf() {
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
				<h2 id="shelf-heading">Latest on my shelf</h2>
				<p className="home-command" aria-hidden="true">
					<b>$</b> cat shelf.txt
				</p>
				{counts && (
					<nav
						className="home-shelf__counts"
						aria-label="Collection by format"
					>
						<IntentLink href="/physical-media?format=cd#collection">
							{counts.cd} {counts.cd === 1 ? "CD" : "CDs"}
							<span aria-hidden="true">→</span>
						</IntentLink>
						<IntentLink href="/physical-media?format=vinyl#collection">
							{counts.vinyl}{" "}
							{counts.vinyl === 1
								? "vinyl record"
								: "vinyl records"}
							<span aria-hidden="true">→</span>
						</IntentLink>
						{counts.mixed > 0 && (
							<IntentLink href="/physical-media?format=mixed#collection">
								{counts.mixed}{" "}
								{counts.mixed === 1
									? "mixed set"
									: "mixed sets"}
								<span aria-hidden="true">→</span>
							</IntentLink>
						)}
					</nav>
				)}
			</div>
			{error ? (
				<p role="status">
					Couldn’t load the shelf.{" "}
					<button
						type="button"
						className="focus-ring"
						onClick={() => void mutate()}
					>
						Try again
					</button>
				</p>
			) : covers?.length === 0 ? (
				<p>No covers to show yet.</p>
			) : (
				<ul className="home-shelf__covers" aria-busy={!covers}>
					{covers
						? covers.map(record => (
								<li key={record.id}>
									<IntentLink
										className="focus-ring"
										href={recordPath(record.id)}
									>
										<RecordArt
											record={record}
											slot="preview"
										/>
										<strong>{record.title}</strong>
										<span>
											{record.artist}{" "}
											<span className="sr-only">
												{formatNames[record.format]}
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
