import {
	ArrowDownRightIcon,
	ArrowUpRightIcon
} from "@heroicons/react/16/solid";
import Image from "next/image";
import { notFound } from "next/navigation";
import { editions } from "../../data/yearbooks";
import { artworkHash, fullView } from "../../lib/artwork";
import { formatFor, releasePath } from "../../data/pohhu";
import { postDate } from "../../data/writing";
import { translator, type Locale } from "../../lib/i18n";
import { SITE_SOURCE_URL } from "../../lib/site";
import { readLiveCollection } from "../../lib/publishedCollection";
import { formatName } from "../../lib/recordLabels";
import {
	archiveLinks,
	articlesFor,
	releasesFor,
	yearbookLink,
	dateLabel,
	inEdition,
	visibleEdition,
	visibleCopies,
	type Edition
} from "../../lib/yearbook";
import { coverFor, rangeLabel } from "./edition";
import { Editor, type Choice } from "./Editor";
import { Shelf } from "./Shelf";
import "../../styles/yearbook.css";

export async function Yearbook({
	book,
	locale
}: {
	book: Edition;
	locale: Locale;
}) {
	if (!visibleEdition(book, process.env)) notFound();
	const t = translator(locale);
	const to = (path: string) => yearbookLink(book, path, locale);
	const date = (day: string) => dateLabel(day, locale);
	const preview = book.status === "draft";
	const art = coverFor(book, locale);
	const artLink = art && to("/digital-art" + artworkHash(art, fullView));
	const writing = articlesFor(book, locale);
	const changes = book.milestones.filter(item => inEdition(book, item.day));
	const copies = await visibleCopies(book, readLiveCollection);
	const releases = releasesFor(book, locale);
	const listening = book.listening.filter(
		entry => inEdition(book, entry.day) && entry.tracks.length
	);
	const older = archiveLinks(editions, book.year);
	const choices: Choice[] = [
		...(art?.title && artLink && book.cover
			? [{ id: book.cover.id, label: art.title, href: artLink }]
			: []),
		...(book.counts
			? [
					{
						id: "shelf",
						label: t("The shelf count", "Plaadiriiuli loendus"),
						href: "#shelf"
					}
			  ]
			: []),
		...writing.map(post => ({
			id: post.path,
			label: post.title,
			href: to(post.path)
		})),
		...changes.map(m => ({
			id: m.commit.slice(0, 7),
			label: m[locale],
			href: "#event-" + m.commit.slice(0, 7)
		})),
		...releases.map(({ release }) => ({
			id: release.slug,
			label: release.title,
			href: to(releasePath(release))
		}))
	];
	const selected = choices.filter(choice =>
		book.highlights.includes(choice.id)
	);
	const yearbook = t("Yearbook", "Aastaraamat");
	const source = (sha: string) => SITE_SOURCE_URL + "/commit/" + sha;
	return (
		<article className="site-shell site-main yb">
			<div className="yb-topline">
				<code aria-hidden="true">$ cat ~/yearbook/{book.year}</code>
				<div>
					{preview && <span>{t("Preview", "Eelvaade")}</span>}
					{rangeLabel(book, locale)}
				</div>
			</div>
			<header className="yb-cover">
				<div>
					<h1>
						<span>{yearbook}</span> {book.year}
						<span aria-hidden="true">_</span>
					</h1>
					<p>{book.intro[locale]}</p>
					<div className="yb-jump">
						{book.counts && (
							<a href="#shelf">
								{t("The shelf", "Plaadiriiul")}{" "}
								<span aria-hidden="true">↓</span>
							</a>
						)}
						{writing.length > 0 && (
							<a href="#writing">
								{t("Writing", "Kirjutised")}{" "}
								<span aria-hidden="true">↓</span>
							</a>
						)}
						{changes.length > 0 && (
							<a href="#site">
								{t("Site history", "Veebilehe ajalugu")}{" "}
								<span aria-hidden="true">↓</span>
							</a>
						)}
					</div>
					{preview && (
						<a className="yb-edit-link" href="#edit">
							{t("Choose highlights", "Vali tähthetked")}{" "}
							<ArrowDownRightIcon className="yb-arrow" />
						</a>
					)}
				</div>
				{art && artLink && book.cover && (
					<figure>
						<a
							href={artLink}
							className="yb-sleeve"
							aria-label={
								t("Open artwork", "Ava teos") +
								" · " +
								art.title
							}
						>
							<span className="yb-vinyl" aria-hidden="true" />
							<span className="yb-jacket">
								<Image
									src={art.image}
									alt={art.alt}
									sizes="(max-width: 760px) 68vw, (max-width: 1360px) 36vw, 475px"
									loading="eager"
									fetchPriority="high"
								/>
							</span>
						</a>
						<figcaption>
							<a href={artLink}>
								<span lang="en">{art.title}</span>{" "}
								<ArrowUpRightIcon className="yb-arrow" />
							</a>
							<a href={source(book.cover.commit)}>
								{t("Added ", "Lisatud ")}
								{date(book.cover.day)}
							</a>
						</figcaption>
					</figure>
				)}
			</header>

			<Shelf book={book} locale={locale} />
			{(["addition", "discovery"] as const).map(kind => {
				const items = copies.filter(row => row.kind === kind);
				if (!items.length) return null;
				return (
					<section className="yb-row" key={kind}>
						<h2>
							{kind === "addition"
								? t("New on the shelf", "Uued plaadid")
								: t("Favourite discoveries", "Lemmikleiud")}
						</h2>
						<ul className="yb-list">
							{items.map((row, i) => (
								<li key={row.href + row.day + i}>
									<time dateTime={row.day}>
										{date(row.day)}
									</time>
									<a href={to(row.href)}>
										{row.artist} — {row.title} ·{" "}
										{formatName(row.format, locale)}
									</a>
								</li>
							))}
						</ul>
					</section>
				);
			})}

			{listening.map(entry => (
				<section className="yb-row" key={entry.day}>
					<div className="yb-heading">
						<p className="yb-label">
							{t("Saved on ", "Salvestatud ")}
							{date(entry.day)}
						</p>
						<h2>{t("On repeat", "Kordusel")}</h2>
						<p>
							{t(
								"Spotify’s rolling four-week ranking on this date.",
								"Spotify viimase nelja nädala edetabel selle kuupäeva seisuga."
							)}
						</p>
					</div>
					<ol className="yb-list">
						{entry.tracks.map((track, index) => (
							<li key={track.spotifyId}>
								<code>
									{String(index + 1).padStart(2, "0")}
								</code>
								<a
									href={
										"https://open.spotify.com/track/" +
										track.spotifyId
									}
								>
									{track.artist} — {track.title}{" "}
									<ArrowUpRightIcon className="yb-arrow" />
								</a>
							</li>
						))}
					</ol>
				</section>
			))}

			{releases.length > 0 && (
				<section className="yb-row">
					<div className="yb-heading">
						<p className="yb-label">$.pohhu¥ × 963 Records</p>
						<h2>
							{t(
								"Pressings we helped fund",
								"Toetatud väljaanded"
							)}
						</h2>
					</div>
					<ul className="yb-list">
						{releases.map(({ release, day }) => (
							<li key={release.slug}>
								<time dateTime={day}>{date(day)}</time>
								<a href={to(releasePath(release))}>
									{release.artists.join(", ")} —{" "}
									{release.title} ·{" "}
									{formatFor(release, locale)} ·{" "}
									{release.pressRun}
								</a>
							</li>
						))}
					</ul>
				</section>
			)}

			{writing.length > 0 && (
				<section className="yb-row yb-writing" id="writing">
					<div className="yb-heading">
						<p className="yb-label">
							{t("By Rait Nigol", "Autor Rait Nigol")}
						</p>
						<h2>{t("Writing", "Kirjutised")}</h2>
						<a href={to("/blog")}>
							{t("All posts", "Kõik postitused")}{" "}
							<span aria-hidden="true">→</span>
						</a>
					</div>
					<div>
						{writing.map(post => (
							<article key={post.path}>
								<time dateTime={post.published}>
									{postDate(post.published, locale)}
								</time>
								<h3>
									<a href={to(post.path)}>
										{post.title}{" "}
										<ArrowUpRightIcon className="yb-arrow" />
									</a>
								</h3>
								<p>{post.summary}</p>
							</article>
						))}
					</div>
				</section>
			)}

			{changes.length > 0 && (
				<section className="yb-row" id="site">
					<div className="yb-heading">
						<p className="yb-label">nigol.ee</p>
						<h2>{t("Site history", "Veebilehe ajalugu")}</h2>
						<a href={to("/colophon")}>
							{t("Colophon", "Veebilehest")}{" "}
							<span aria-hidden="true">→</span>
						</a>
					</div>
					<ol className="yb-list">
						{changes.map(m => (
							<li
								key={m.commit}
								id={"event-" + m.commit.slice(0, 7)}
							>
								<time dateTime={m.day}>{date(m.day)}</time>
								<a
									href={
										m.href === "/et" ? m.href : to(m.href)
									}
								>
									{m[locale]}
									{preview &&
										to(m.href).startsWith("https://") && (
											<>
												{" "}
												<ArrowUpRightIcon className="yb-arrow" />
											</>
										)}
								</a>
								<a
									className="yb-ref"
									href={source(m.commit)}
									aria-label={
										t("View commit ", "Vaata muudatust ") +
										m.commit.slice(0, 7)
									}
								>
									{m.commit.slice(0, 7)}
								</a>
							</li>
						))}
					</ol>
				</section>
			)}

			{selected.length > 0 && (
				<section className="yb-row">
					<h2>{t("My highlights", "Minu valik")}</h2>
					<ul>
						{selected.map(c => (
							<li key={c.id}>
								<a href={c.href}>{c.label}</a>
							</li>
						))}
					</ul>
				</section>
			)}
			{book.closing?.[locale] && (
				<section className="yb-row">
					<h2>{t("Closing note", "Lõpusõna")}</h2>
					<p className="yb-closing">{book.closing[locale]}</p>
				</section>
			)}
			{preview && (
				<Editor locale={locale} year={book.year} options={choices} />
			)}
			{older.length > 0 && (
				<nav
					className="yb-row"
					aria-label={t("Previous years", "Varasemad aastad")}
				>
					<h2>{t("Previous years", "Varasemad aastad")}</h2>
					<div>
						{older.map(year => (
							<a key={year} href={to("/" + year)}>
								{year}
							</a>
						))}
					</div>
				</nav>
			)}
		</article>
	);
}
