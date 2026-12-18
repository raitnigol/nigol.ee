import Link from "next/link";
import { connection } from "next/server";
import { PlinthHost, ShelfLink } from "../../components/collection/Plinth";
import { artistPath } from "../../lib/catalogue";
import { getPublishedCollection } from "../../lib/publishedCollection";
import { pageMetadata } from "../../lib/metadata";
import { formatNames, recordPath } from "../../lib/recordPath";
import "../../styles/collection-modern.css";
import "../../styles/print.css";

export const metadata = pageMetadata(
	"CD and vinyl index · Rait Nigol",
	"An alphabetical index of the artists and releases in Rait’s physical music collection.",
	"/records"
);

export default async function RecordIndex() {
	await connection();
	const records = await getPublishedCollection();
	const unique = new Map<string, (typeof records)[number]>();
	for (const record of records) {
		if (!unique.has(record.id)) unique.set(record.id, record);
	}
	const releases = [...unique.values()].sort(
		(a, b) =>
			a.artist.localeCompare(b.artist, "en") ||
			a.title.localeCompare(b.title, "en")
	);
	return (
		<section className="rr-room site-shell rr-index-page print-records">
			<PlinthHost />
			<h1 className="rr-heading">Record index</h1>
			<nav className="rr-index" aria-label="Collection">
				<ShelfLink />
				<Link prefetch={false} href="/records/artists">
					Artists A–Z
				</Link>
				<Link
					prefetch={false}
					href="/physical-media"
					className="rr-link-button"
				>
					Browse the shelves
				</Link>
			</nav>
			<ul>
				{releases.map(record => (
					<li key={record.id}>
						<div className="rr-index-entry">
							<a href={artistPath(record.artist)}>
								<strong>{record.artist}</strong>
							</a>
							<a href={recordPath(record)}>
								<span>
									{record.title}
									<span className="rr-sr">
										{" "}
										by {record.artist}
									</span>
								</span>
								<small>
									{[
										formatNames[record.format],
										record.year,
										record.catalogNumber
									]
										.filter(Boolean)
										.join(" · ")}
								</small>
							</a>
						</div>
						<ShelfLink record={record} />
					</li>
				))}
			</ul>
			<p className="print-origin">
				www.nigol.ee/records · {releases.length} releases
			</p>
		</section>
	);
}
