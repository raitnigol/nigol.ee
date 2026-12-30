import { localPath, translator, type Locale } from "../../../lib/i18n";
import Link from "next/link";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { connection } from "next/server";
import { RecordContent } from "../../../components/collection/RecordDetail";
import { JsonLd } from "../../../components/JsonLd";
import { getPublishedCollection } from "../../../lib/publishedCollection";
import { recordExtras } from "../../../lib/recordExtras";
import { editions } from "../../../lib/catalogue";
import { recordMetadata } from "../../../lib/metadata";
import { recordSchema } from "../../../lib/musicSchema";
import {
	editionId,
	findRelease,
	recordPath,
	recordSlug
} from "../../../lib/recordPath";
import "../../../styles/collection-modern.css";

export type Props = {
	params: Promise<{ id: string }>;
	searchParams?: Promise<{ track?: string | string[] }>;
};

// Metadata and body must resolve against the same published catalogue.
const getRecord = cache(async (id: string, locale: Locale) => {
	await connection();
	const records = await getPublishedCollection();
	const record = findRelease(records, id);
	if (!record) notFound();
	if (recordSlug(record) !== id)
		permanentRedirect(localPath(recordPath(record), locale));
	const copies = record.edition
		? records
				.filter(row => editionId(row) === record.id)
				.map(row => row.copyId)
		: undefined;
	return {
		record,
		versions: editions(records, record),
		copies,
		extras: recordExtras(records, record, locale, "edition")
	};
});

export async function metadataFor({ params }: Props, locale: Locale) {
	const { record } = await getRecord((await params).id, locale);
	return recordMetadata(record, locale);
}

export async function RecordPage({
	params,
	searchParams,
	locale
}: Props & { locale: Locale }) {
	const t = translator(locale);
	const { record, versions, copies, extras } = await getRecord(
		(
			await params
		).id,
		locale
	);
	const position = (await searchParams)?.track;
	const query =
		typeof position === "string" &&
		extras.details?.tracks.some(track => track.position === position)
			? position
			: undefined;
	return (
		<article className="rr-room site-shell rr-index-page">
			<JsonLd data={recordSchema(record, locale)} />
			<nav
				aria-label={t("Collection", "Plaadikogu")}
				className="rr-index"
			>
				<Link
					prefetch={false}
					href={localPath("/physical-media", locale)}
				>
					{t("Browse the shelves", "Sirvi plaate")}
				</Link>
				<Link prefetch={false} href={localPath("/records", locale)}>
					{t("Full record index", "Kõik plaadid")}
				</Link>
			</nav>
			<RecordContent
				record={record}
				versions={versions}
				copies={copies}
				extras={extras}
				query={query}
				standalone
			/>
		</article>
	);
}
