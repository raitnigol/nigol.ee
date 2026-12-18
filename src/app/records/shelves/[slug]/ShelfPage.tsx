import { formatName, recordDescription } from "../../../../lib/recordLabels";
import { localPath, translator, type Locale } from "../../../../lib/i18n";
import { cache } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { CopyLink } from "../../../../components/CopyLink";
import { RecordArt } from "../../../../components/collection/RecordArt";
import { publicShelves } from "../../../../lib/handpicked";
import { pageMetadata } from "../../../../lib/metadata";
import { getPublishedCollection } from "../../../../lib/publishedCollection";
import { recordPath } from "../../../../lib/recordPath";
import { SITE_URL } from "../../../../lib/site";
import "../../../../styles/collection-modern.css";
import "../../../../styles/handpicked.css";

export type Props = { params: Promise<{ slug: string }> };
const getShelf = cache(async (slug: string, locale: Locale) => {
	await connection();
	const shelves = publicShelves(await getPublishedCollection(), locale);
	const shelf = shelves.find(s => s.slug === slug);
	if (!shelf) notFound();
	return { shelf, others: shelves.filter(s => s !== shelf) };
});

export async function metadataFor({ params }: Props, locale: Locale) {
	const t = translator(locale);
	const { shelf } = await getShelf((await params).slug, locale);
	const meta = pageMetadata(
		shelf.name,
		shelf.description,
		shelf.path,
		locale
	);
	const images = [
		{
			url: SITE_URL + localPath(shelf.path, locale) + "/share.png",
			width: 1200,
			height: 630,
			alt:
				shelf.name +
				" · " +
				shelf.count +
				t(" from Rait Nigol’s collection", " Rait Nigoli plaadikogust")
		}
	];
	return {
		...meta,
		openGraph: { ...meta.openGraph, images },
		twitter: { ...meta.twitter, images }
	};
}

export async function ShelfPage({
	params,
	locale
}: Props & { locale: Locale }) {
	const t = translator(locale);
	const { shelf, others } = await getShelf((await params).slug, locale);
	return (
		<article className="rr-room site-shell site-main rr-artists rr-selection">
			<a
				className="rr-back"
				href={localPath("/physical-media#selections", locale)}
			>
				← {t("Handpicked shelves", "Valik mu riiulitelt")}
			</a>
			<h1 className="rr-heading">{shelf.name}</h1>
			<p className="pick-intro">{shelf.description}</p>
			<div className="pick-tools">
				<span>{shelf.count}</span>
				<CopyLink
					className="rr-link-button"
					href={shelf.path}
					label={t("Copy shelf link", "Kopeeri valiku link")}
				/>
			</div>
			<ol className="pick-grid">
				{shelf.records.map((r, i) => (
					<li key={r.id}>
						<a
							className="rr-record"
							href={localPath(recordPath(r), locale)}
						>
							<span className="rr-record-cover">
								<RecordArt
									record={{ image: r.image }}
									slot="grid"
									priority={i === 0}
								/>
							</span>
							<span className="pick-meta">
								<span aria-hidden="true">
									{String(i + 1).padStart(2, "0")}
								</span>
								{formatName(r.format, locale)}
								{r.year && " / " + r.year}
							</span>
							<strong>{r.title}</strong>
							<span className="pick-artist">{r.artist}</span>
						</a>
						{shelf.slug === "inside-the-sleeve" &&
							r.description && (
								<p>
									{recordDescription(r.description, locale)}
								</p>
							)}
					</li>
				))}
			</ol>
			{others.length > 0 && (
				<nav
					aria-label={t(
						"More handpicked shelves",
						"Veel valikuid minu riiulitelt"
					)}
					className="pick-more"
				>
					{others.map(s => (
						<a
							key={s.slug}
							className="rr-back"
							href={localPath(s.path, locale)}
						>
							{s.name} →
						</a>
					))}
				</nav>
			)}
		</article>
	);
}
