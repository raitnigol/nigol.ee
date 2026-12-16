import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { RecordContent } from "../../../components/collection/RecordDetail";
import { JsonLd } from "../../../components/JsonLd";
import { getPublishedCollection } from "../../../lib/publishedCollection";
import { editions } from "../../../lib/catalogue";
import { artworkMetadata, pageMetadata } from "../../../lib/metadata";
import { recordSchema } from "../../../lib/musicSchema";
import { formatNames, recordPath } from "../../../lib/recordPath";
import "../../../styles/collection-modern.css";

type Props = { params: Promise<{ id: string }> };

// Metadata and body must resolve against the same published catalogue.
const getRecord = cache(async (id: string) => {
	await connection();
	const records = await getPublishedCollection();
	const record = records.find(item => item.id === id);
	if (!record) notFound();
	return { record, versions: editions(records, record) };
});

export async function generateMetadata({ params }: Props) {
	const { record } = await getRecord((await params).id);
	const format = formatNames[record.format];
	const edition = [format, record.year, record.label, record.catalogNumber]
		.filter(Boolean)
		.join(" · ");
	return artworkMetadata(
		pageMetadata(
			record.title + " by " + record.artist + " · " + format,
			record.artist +
				" — " +
				record.title +
				" (" +
				edition +
				") from Rait Nigol’s collection.",
			recordPath(record.id)
		),
		record.image,
		record.artist + " — " + record.title + " (" + format + ")"
	);
}

export default async function RecordPage({ params }: Props) {
	const { record, versions } = await getRecord((await params).id);
	return (
		<article className="rr-room site-shell rr-index-page">
			<JsonLd data={recordSchema(record)} />
			<nav aria-label="Collection" className="rr-index">
				<Link prefetch={false} href="/physical-media">
					Browse the shelves
				</Link>
				<Link prefetch={false} href="/records">
					Full record index
				</Link>
			</nav>
			<RecordContent record={record} versions={versions} standalone />
		</article>
	);
}
