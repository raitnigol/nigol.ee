"use client";

import "../styles/search-dialog.css";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	cdGuidePost,
	firstPost,
	posts,
	postDate,
	postFor
} from "../data/writing";
import { digitalArtFor } from "../data/digitalArt";
import { physicalReleasesFor, releasePath } from "../data/pohhu";
import { socials } from "../data/socials";
import { artworkHash, fullView } from "../lib/artwork";
import { plinthHref } from "../lib/plinthLink";
import { spotifyListeningRoomEnabled } from "../lib/site";
import { songLabel } from "../lib/trackSearch";
import { searchHits, type SearchHit } from "../lib/siteSearch";

import { useLocale } from "./useLocale";
import { type Locale, localPath, translator } from "../lib/i18n";
const kinds: Record<SearchHit["kind"], string> = {
	Record: "Plaat",
	Page: "Leht",
	Project: "Projekt",
	Artist: "Artist",
	Release: "Väljaanne",
	Art: "Kunst",
	Profile: "Profiil",
	Photo: "Foto",
	Post: "Postitus"
};
function siteShortcuts(locale: Locale) {
	const room = plinthHref();
	const t = translator(locale);
	const physicalReleases = physicalReleasesFor(locale);
	const digitalArt = digitalArtFor(locale);
	const shortcuts: SearchHit[] = [
		{
			kind: "Page",
			name: "Rait Nigol",
			href: "/",
			detail: t("Home", "Avaleht"),
			tags: "whoami profile CISO administrator profiil infoturbejuht süsteemiadministraator eesti interneti sihtasutus"
		},
		...(room
			? [
					{
						kind: "Project" as const,
						name: "Plinth",
						detail: t("3D listening room", "3D-kuulamistuba"),
						href: room
					}
			  ]
			: []),
		{
			kind: "Page",
			name: t("Media collection", "Plaadikogu"),
			href: "/physical-media#collection",
			detail: t("Vinyl & CDs", "Vinüülid ja CD-d"),
			tags: "shelves records riiulid plaadid kogu vinüülplaadid"
		},
		{
			kind: "Page",
			name: t("Artists", "Artistid"),
			href: "/records/artists",
			detail: "A–Z"
		},
		{
			kind: "Page",
			name: "$.pohhu¥",
			detail: t("Music", "Muusika"),
			href: "/music",
			tags: "pohhu collective 963 Records"
		},
		{
			kind: "Art",
			name: t("Digital art", "Digikunst"),
			href: "/digital-art",
			tags: "artwork gallery galerii pildid"
		},
		{
			kind: "Photo",
			name: "Kivi Baar",
			href: "/music/kivi-baar",
			detail: t("Exhibition archive", "Näituse arhiiv"),
			tags: "photos Tartu January"
		},
		{
			kind: "Page",
			name: t("Work & awards", "Töö ja tunnustus"),
			href: "/#work",
			tags: "EIS Estonian Internet Foundation .ee DNS ISO security"
		},
		{
			kind: "Page",
			name: t("About", "Minust"),
			href: "/#about",
			tags: "Beyond work vaba aeg minust"
		},
		{
			kind: "Page",
			name: t("Listening history", "Kuulamisajalugu"),
			href: "/physical-media#spotify-listening",
			detail: "Spotify"
		},
		...(spotifyListeningRoomEnabled
			? [
					{
						kind: "Page" as const,
						name: t("Listening room", "Kuulamistuba"),
						href: "/physical-media#listening",
						detail: "Spotify"
					}
			  ]
			: []),
		{
			kind: "Page",
			name: "Terminal",
			href: "/#terminal",
			detail: t("Keyboard shortcuts", "Kiirklahvid"),
			tags: "commands shell help history neofetch"
		},
		{
			kind: "Page",
			name: t("Now playing", "Praegu mängib"),
			href: "/#spotify",
			detail: "Spotify",
			tags: "last played viimati kuulatud"
		},
		{
			kind: "Page",
			name: "Merch",
			href: "/music#pohhu-merch",
			detail: "Kevilnius",
			tags: "shirt särk"
		},
		{
			kind: "Page",
			name: t("Lineup", "Koosseis"),
			href: "/music#pohhu-lineup",
			tags: "Kevilnius"
		},
		{
			kind: "Page",
			name: "Cowsay",
			href: "/#cowsay",
			tags: "copypasta terminal"
		},
		{
			kind: "Page",
			name: t("Blog", "Blogi"),
			href: "/blog",
			tags: "writing posts music tech collecting kirjutised muusika tehnoloogia kogumine"
		},
		...posts
			.map(post => postFor(post, locale))
			.map(post => ({
				kind: "Post" as const,
				name: post.title,
				detail: postDate(post.published, locale),
				href: post.path,
				tags:
					"blog " +
					(post.path === cdGuidePost.path
						? "CD compact disc matrix IFPI SID runout pressing Discogs CD-R maatriksikood väljaanne plaadikogu "
						: post.path === firstPost.path
						? "website veebileht records catalogue pressing "
						: "website veebileht network DNS HTTPS CDN võrk brauser ") +
					post.summary
			})),
		{
			kind: "Page",
			name: t("One visit to nigol.ee", "Üks käik lehele nigol.ee"),
			href: "/network",
			detail: t("Network walkthrough", "Võrguühendus samm-sammult"),
			tags: "network DNS HTTP HTTPS TLS CDN Vercel browser"
		},
		{
			kind: "Page",
			name: t("Colophon", "Veebilehest"),
			detail: t("How nigol.ee is built", "Kuidas nigol.ee on ehitatud"),
			href: "/colophon",
			tags: "technology stack site source code github tests lighthouse security next.js lähtekood testid tehnoloogia turvalisus"
		},
		{
			kind: "Page",
			name: t("Collection history", "Kogu ajalugu"),
			href: "/physical-media#collection-history",
			tags: "CD vinyl counts graph timeline statistics shelf growth ajalugu graafik statistika"
		},
		...physicalReleases.map(release => ({
			kind: "Release" as const,
			name: release.title,
			href: releasePath(release),
			detail: release.artists.join(", "),
			tags: release.pressRun
		})),
		...digitalArt.flatMap(work => [
			{
				kind: "Art" as const,
				name: work.title ?? work.fileName,
				href: "/digital-art" + artworkHash(work, fullView),
				tags: work.alt
			},
			...(work.details ?? []).map(view => ({
				kind: "Art" as const,
				name: view.label,
				href: "/digital-art" + artworkHash(work, view),
				detail: work.title
			}))
		]),
		...socials.map(s => ({
			kind: "Profile" as const,
			name: s.name,
			href: s.url,
			tags: "social links contact kontakt sotsiaalmeedia"
		}))
	];

	return shortcuts;
}
// Keep the strongest match first, even when it is an artist or page.
function groupHits(hits: SearchHit[], locale: Locale) {
	const t = translator(locale);
	const records = hits.filter(hit => hit.kind === "Record");
	const others = hits.filter(hit => hit.kind !== "Record");
	const groups = [
		{ label: t("Records", "Plaadid"), hits: records },
		{
			label:
				others.length && others.every(hit => hit.kind === "Artist")
					? t("Artists", "Artistid")
					: t("Site results", "Lehelt"),
			hits: others
		}
	];
	if (hits[0]?.kind !== "Record") groups.reverse();
	return groups.filter(group => group.hits.length);
}

export default function SearchDialog({ dismiss }: { dismiss: () => void }) {
	const locale = useLocale();
	const t = translator(locale);
	const shortcuts = useMemo(() => siteShortcuts(locale), [locale]);
	const dialog = useRef<HTMLDialogElement>(null);
	const input = useRef<HTMLInputElement>(null);
	const [query, setQuery] = useState("");
	const [cursor, setCursor] = useState(0);
	const [index, setIndex] = useState<SearchHit[]>();
	const [unavailable, setUnavailable] = useState(false);

	useEffect(() => {
		const node = dialog.current!;
		const controller = new AbortController();
		const previous = document.activeElement;
		node.showModal();
		input.current?.focus();
		fetch(locale === "et" ? "/api/search?lang=et" : "/api/search", {
			signal: controller.signal,
			cache: "no-store"
		})
			.then(response => {
				if (!response.ok) throw Error();
				return response.json();
			})
			.then(data => {
				if (!Array.isArray(data)) throw Error();
				setIndex(data);
			})
			.catch(() => {
				if (!controller.signal.aborted) setUnavailable(true);
			});
		return () => {
			controller.abort();
			node.close();
			if (previous instanceof HTMLElement && previous.isConnected)
				previous.focus({ preventScroll: true });
		};
	}, [locale]);
	const results = useMemo(
		() =>
			query.trim()
				? searchHits(query, [...shortcuts, ...(index ?? [])])
				: shortcuts,
		[index, query, shortcuts]
	);
	const groups = useMemo(() => groupHits(results, locale), [results, locale]);
	const active = Math.min(cursor, results.length - 1);
	useEffect(() => {
		if (active <= 0)
			document.getElementById("finder-results")?.scrollTo(0, 0);
		else
			document
				.getElementById("finder-" + active)
				?.scrollIntoView({ block: "nearest" });
	}, [active, query, index]);
	return (
		<dialog
			className="site-finder"
			ref={dialog}
			aria-label={t("Site search", "Otsing")}
			onCancel={dismiss}
			onClick={event => {
				if (event.target === event.currentTarget) {
					const b = event.currentTarget.getBoundingClientRect();
					if (
						event.clientX < b.left ||
						event.clientX > b.right ||
						event.clientY < b.top ||
						event.clientY > b.bottom
					)
						dismiss();
				}
			}}
		>
			<div className="site-finder__head">
				<span aria-hidden="true">~ $</span>
				<input
					ref={input}
					value={query}
					role="combobox"
					autoComplete="off"
					autoCapitalize="off"
					spellCheck={false}
					aria-controls="finder-results"
					aria-expanded="true"
					aria-autocomplete="list"
					aria-label={t(
						"Search records, songs, artists and pages",
						"Otsi plaate, lugusid, artiste ja lehti"
					)}
					aria-activedescendant={
						active >= 0 ? "finder-" + active : undefined
					}
					placeholder={t(
						"Records, songs, artists, pages…",
						"Plaadid, lood, artistid, lehed…"
					)}
					onChange={event => {
						setQuery(event.target.value);
						setCursor(0);
					}}
					onKeyDown={event => {
						if (!results.length || event.nativeEvent.isComposing)
							return;
						if (
							event.key === "ArrowDown" ||
							event.key === "ArrowUp"
						) {
							event.preventDefault();
							setCursor(
								(active +
									(event.key === "ArrowDown" ? 1 : -1) +
									results.length) %
									results.length
							);
						}
						if (event.key === "Enter") {
							event.preventDefault();
							document
								.getElementById("finder-" + active)
								?.click();
						}
					}}
				/>
				<button
					type="button"
					onClick={dismiss}
					aria-label={t("Esc — Close search", "Esc — Sulge otsing")}
				>
					Esc
				</button>
			</div>
			<div
				className="site-finder__list"
				id="finder-results"
				role="listbox"
				aria-label={t("Results", "Tulemused")}
			>
				{groups.map((group, section) => (
					<div
						key={group.label}
						role="group"
						aria-label={group.label}
					>
						{groups.length > 1 && (
							<div
								className="site-finder__group"
								aria-hidden="true"
							>
								{group.label} <span>({group.hits.length})</span>
							</div>
						)}
						{group.hits.map((hit, position) => {
							const i =
								(section ? groups[0].hits.length : 0) +
								position;
							return (
								<a
									key={hit.href}
									role="option"
									aria-selected={active === i}
									id={"finder-" + i}
									tabIndex={-1}
									href={localPath(hit.href, locale)}
									onClick={dismiss}
									onPointerMove={event => {
										if (event.pointerType === "mouse")
											setCursor(i);
									}}
								>
									<span className="site-finder__name">
										{hit.name}
										{hit.kind === "Record" &&
											hit.matchedSong && (
												<small>
													{songLabel(
														hit.matchedSong,
														locale
													)}
												</small>
											)}
										{hit.detail && (
											<small>{hit.detail}</small>
										)}
									</span>
									<span className="site-finder__kind">
										{locale === "et"
											? kinds[hit.kind]
											: hit.kind}
									</span>
								</a>
							);
						})}
					</div>
				))}
			</div>
			<div className="site-finder__status">
				<span role="status">
					{unavailable
						? t(
								"Record search unavailable",
								"Plaadiotsing pole saadaval"
						  )
						: !index
						? t("Loading records…", "Laadin plaate…")
						: query.trim()
						? results.length === 0
							? t("No matches", "Vasteid ei leitud")
							: results.length +
							  (results.length === 1
									? t(" result", " vaste")
									: t(" results", " vastet"))
						: t("Shortcuts", "Otseteed")}
				</span>
				<span>
					{t(
						"↑ ↓ Navigate · Enter to open",
						"↑ ↓ Liigu · Enter avab"
					)}
				</span>
			</div>
		</dialog>
	);
}
