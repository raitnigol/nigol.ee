import Link from "next/link";
import { connection } from "next/server";
import { getPublishedCollection } from "../../../lib/publishedCollection";
import { artistCounts, artistPath } from "../../../lib/catalogue";
import { pageMetadata } from "../../../lib/metadata";
import "../../../styles/collection-modern.css";

export const metadata = pageMetadata(
	"Artists on my shelves",
	"Browse Rait Nigol’s record collection by artist.",
	"/records/artists"
);

export default async function ArtistDirectory() {
	await connection();
	const records = await getPublishedCollection();
	const artists = artistCounts(records);
	const groups = new Map<string, typeof artists>();
	for (const entry of artists) {
		const letter = entry.artist[0].toLocaleUpperCase();
		const key = /^[0-9]$/.test(letter) ? "0–9" : letter;
		const group = groups.get(key) ?? [];
		group.push(entry);
		groups.set(key, group);
	}
	return (
		<div className="rr-room site-shell site-main rr-artists">
			<nav className="rr-directory-nav" aria-label="Collection">
				<a className="rr-back" href="/physical-media#collection">
					← Media collection
				</a>
				<Link prefetch={false} className="rr-back" href="/records">
					Record index →
				</Link>
			</nav>
			<h1 className="rr-heading">Artists</h1>
			<p className="rr-credit">
				{artists.length} artists · {records.length} records
			</p>
			<nav className="rr-alphabet" aria-label="Jump to artist initial">
				{[...groups.keys()].map(key => (
					<a key={key} href={"#artists-" + key}>
						{key}
					</a>
				))}
			</nav>
			{[...groups].map(([key, rows]) => (
				<section id={"artists-" + key} className="rr-letter" key={key}>
					<h2>{key}</h2>
					<ul>
						{rows.map(({ artist, count }) => (
							<li key={artist}>
								<a href={artistPath(artist)}>
									{artist} <span>{count}</span>
								</a>
							</li>
						))}
					</ul>
				</section>
			))}
		</div>
	);
}
