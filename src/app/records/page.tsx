import Link from "next/link";
import { connection } from "next/server";
import { getPublishedCollection } from "../../lib/publishedCollection";
import { pageMetadata } from "../../lib/metadata";
import { formatNames, recordPath } from "../../lib/recordPath";
import "../../styles/collection-modern.css";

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
		<section className="rr-room site-shell rr-index-page">
			<h1 className="rr-heading">Record index</h1>
			<Link
				prefetch={false}
				href="/physical-media"
				className="rr-link-button"
			>
				Browse the shelves
			</Link>
			<ul>
				{releases.map(record => (
					<li key={record.id}>
						<a href={recordPath(record.id)}>
							<span>
								<strong>{record.artist}</strong> ·{" "}
								{record.title}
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
					</li>
				))}
			</ul>
		</section>
	);
}
