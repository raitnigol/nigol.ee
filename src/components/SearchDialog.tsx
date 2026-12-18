"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { firstPost, posts, postDate } from "../data/writing";
import { digitalArt } from "../data/digitalArt";
import { physicalReleases, releasePath } from "../data/pohhu";
import { socials } from "../data/socials";
import { artworkHash, fullView } from "../lib/artwork";
import { plinthHref } from "../lib/plinthLink";
import { spotifyListeningRoomEnabled } from "../lib/site";
import { searchHits, type SearchHit } from "../lib/siteSearch";

const room = plinthHref();
const shortcuts: SearchHit[] = [
	{
		kind: "Page",
		name: "Rait Nigol",
		href: "/",
		detail: "Home",
		tags: "whoami profile CISO administrator"
	},
	{
		kind: "Page",
		name: "Rait Nigol eesti keeles",
		href: "/et",
		detail: "Töö ja tunnustus",
		tags: "profile estonian infoturbejuht süsteemiadministraator eesti interneti sihtasutus"
	},
	...(room
		? [
				{
					kind: "Project" as const,
					name: "Plinth",
					detail: "3D listening room",
					href: room
				}
		  ]
		: []),
	{
		kind: "Page",
		name: "Media collection",
		href: "/physical-media#collection",
		detail: "Vinyl & CDs",
		tags: "shelves records"
	},
	{ kind: "Page", name: "Artists", href: "/records/artists", detail: "A–Z" },
	{
		kind: "Page",
		name: "$.pohhu¥",
		detail: "Music",
		href: "/music",
		tags: "pohhu collective 963 Records"
	},
	{
		kind: "Art",
		name: "Digital art",
		href: "/digital-art",
		tags: "artwork gallery"
	},
	{
		kind: "Photo",
		name: "Kivi Baar",
		href: "/music/kivi-baar",
		detail: "Exhibition archive",
		tags: "photos Tartu January"
	},
	{
		kind: "Page",
		name: "Work & awards",
		href: "/#work",
		tags: "EIS Estonian Internet Foundation .ee DNS ISO security"
	},
	{ kind: "Page", name: "About", href: "/#about", tags: "Beyond work" },
	{
		kind: "Page",
		name: "Listening history",
		href: "/physical-media#spotify-listening",
		detail: "Spotify"
	},
	...(spotifyListeningRoomEnabled
		? [
				{
					kind: "Page" as const,
					name: "Listening room",
					href: "/physical-media#listening",
					detail: "Spotify"
				}
		  ]
		: []),
	{
		kind: "Page",
		name: "Terminal",
		href: "/#terminal",
		detail: "Keyboard shortcuts",
		tags: "commands shell help history neofetch"
	},
	{ kind: "Page", name: "Now playing", href: "/#spotify", detail: "Spotify" },
	{
		kind: "Page",
		name: "Merch",
		href: "/music#pohhu-merch",
		detail: "Kevilnius",
		tags: "shirt"
	},
	{
		kind: "Page",
		name: "Lineup",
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
		name: "Blog",
		href: "/blog",
		tags: "writing posts music tech collecting"
	},
	...posts.map(post => ({
		kind: "Post" as const,
		name: post.title,
		detail: postDate(post.published),
		href: post.path,
		tags:
			"blog website " +
			(post.path === firstPost.path
				? "records catalogue pressing "
				: "network DNS HTTPS CDN ") +
			post.summary
	})),
	{
		kind: "Page",
		name: "One visit to nigol.ee",
		href: "/network",
		detail: "Network walkthrough",
		tags: "network DNS HTTP HTTPS TLS CDN Vercel browser"
	},
	{
		kind: "Page",
		name: "Colophon",
		detail: "How nigol.ee is built",
		href: "/colophon",
		tags: "technology stack site source code github tests lighthouse security next.js"
	},
	{
		kind: "Page",
		name: "Collection history",
		href: "/physical-media#collection-history",
		tags: "CD vinyl counts graph timeline statistics shelf growth"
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
		tags: "social links contact"
	}))
];

// Keep the strongest match first, even when it is an artist or page.
function groupHits(hits: SearchHit[]) {
	const records = hits.filter(hit => hit.kind === "Record");
	const others = hits.filter(hit => hit.kind !== "Record");
	const groups = [
		{ label: "Records", hits: records },
		{
			label:
				others.length && others.every(hit => hit.kind === "Artist")
					? "Artists"
					: "Site results",
			hits: others
		}
	];
	if (hits[0]?.kind !== "Record") groups.reverse();
	return groups.filter(group => group.hits.length);
}

export default function SearchDialog({ dismiss }: { dismiss: () => void }) {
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
		fetch("/api/search", { signal: controller.signal, cache: "no-store" })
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
	}, []);
	const results = useMemo(
		() =>
			query.trim()
				? searchHits(query, [...shortcuts, ...(index ?? [])])
				: shortcuts,
		[index, query]
	);
	const groups = useMemo(() => groupHits(results), [results]);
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
			aria-label="Site search"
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
					aria-label="Search records, artists and pages"
					aria-activedescendant={
						active >= 0 ? "finder-" + active : undefined
					}
					placeholder="Records, artists, posts, pages…"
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
					aria-label="Esc — Close search"
				>
					Esc
				</button>
			</div>
			<div
				className="site-finder__list"
				id="finder-results"
				role="listbox"
				aria-label="Results"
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
									href={hit.href}
									onClick={dismiss}
									onPointerMove={event => {
										if (event.pointerType === "mouse")
											setCursor(i);
									}}
								>
									<span className="site-finder__name">
										{hit.name}
										{hit.detail && (
											<small>{hit.detail}</small>
										)}
									</span>
									<span className="site-finder__kind">
										{hit.kind}
										{hit.href.startsWith("https:")
											? " ↗"
											: ""}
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
						? "Record search unavailable"
						: !index
						? "Loading records…"
						: query.trim()
						? results.length === 0
							? "No matches"
							: results.length +
							  " result" +
							  (results.length === 1 ? "" : "s")
						: "Shortcuts"}
				</span>
				<span>↑ ↓ Navigate · Enter to open</span>
			</div>
		</dialog>
	);
}
