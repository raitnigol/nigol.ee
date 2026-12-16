import { cache } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { CopyLink } from "../../../../components/CopyLink";
import { RecordArt } from "../../../../components/collection/RecordArt";
import { publicShelves } from "../../../../lib/handpicked";
import { pageMetadata } from "../../../../lib/metadata";
import { getPublishedCollection } from "../../../../lib/publishedCollection";
import { formatNames, recordPath } from "../../../../lib/recordPath";
import { SITE_URL } from "../../../../lib/site";
import "../../../../styles/collection-modern.css";
import "../../../../styles/handpicked.css";

type Props = { params: Promise<{ slug: string }> };
const getShelf = cache(async (slug: string) => {
	await connection();
	const shelves = publicShelves(await getPublishedCollection());
	const shelf = shelves.find(s => s.slug === slug);
	if (!shelf) notFound();
	return { shelf, others: shelves.filter(s => s !== shelf) };
});

export async function generateMetadata({ params }: Props) {
	const { shelf } = await getShelf((await params).slug);
	const meta = pageMetadata(shelf.name, shelf.description, shelf.path);
	const images = [
		{
			url: SITE_URL + shelf.path + "/share.png",
			width: 1200,
			height: 630,
			alt:
				shelf.name +
				" · " +
				shelf.count +
				" from Rait Nigol’s collection"
		}
	];
	return {
		...meta,
		openGraph: { ...meta.openGraph, images },
		twitter: { ...meta.twitter, images }
	};
}

export default async function ShelfPage({ params }: Props) {
	const { shelf, others } = await getShelf((await params).slug);
	return (
		<article className="rr-room site-shell site-main rr-artists rr-selection">
			<a className="rr-back" href="/physical-media#selections">
				← Handpicked shelves
			</a>
			<h1 className="rr-heading">{shelf.name}</h1>
			<p className="pick-intro">{shelf.description}</p>
			<div className="pick-tools">
				<span>{shelf.count}</span>
				<CopyLink
					className="rr-link-button"
					href={shelf.path}
					label="Copy shelf link"
				/>
			</div>
			<ol className="pick-grid">
				{shelf.records.map((r, i) => (
					<li key={r.id}>
						<a className="rr-record" href={recordPath(r)}>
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
								{formatNames[r.format]}
								{r.year && " / " + r.year}
							</span>
							<strong>{r.title}</strong>
							<span className="pick-artist">{r.artist}</span>
						</a>
						{shelf.slug === "inside-the-sleeve" &&
							r.description && <p>{r.description}</p>}
					</li>
				))}
			</ol>
			{others.length > 0 && (
				<nav aria-label="More handpicked shelves" className="pick-more">
					{others.map(s => (
						<a key={s.slug} className="rr-back" href={s.path}>
							{s.name} →
						</a>
					))}
				</nav>
			)}
		</article>
	);
}
