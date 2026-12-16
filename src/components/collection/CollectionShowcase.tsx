"use client";

import Link from "next/link";
import {
	LinkIcon,
	MagnifyingGlassIcon,
	ArrowPathIcon,
	ChevronDownIcon,
	CalendarDaysIcon,
	PencilIcon,
	CheckIcon,
	ArrowUpRightIcon,
	ArrowDownIcon
} from "@heroicons/react/24/outline";
import { CollectionHistory } from "./CollectionHistory";
import { CopyLink } from "../CopyLink";
import {
	editions,
	editRecordQuery,
	filterRecords,
	parseRecordQuery,
	queryLimit,
	setFilters,
	shelfPage,
	shelfPath,
	type ShelfFilters
} from "../../lib/catalogue";
import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState
} from "react";
import { recordPath } from "../../lib/recordPath";
import { spotifyListeningRoomEnabled } from "../../lib/site";
import {
	type ShelfRecord,
	type ShelfPayload,
	unpackShelfRecord
} from "../../lib/shelfRecord";
import { SpotifyListeningSection } from "../SpotifyListeningSection";
import {
	cancelOnInteraction,
	releasePreview,
	locateCopy,
	type Position,
	formatAnchors,
	syncFormatLink,
	type RoomState,
	formats,
	restorePosition,
	takeShelfReload,
	trackShelf,
	type Format,
	type Sort
} from "./collectionPosition";
import { LazyListeningRoom } from "./LazyListeningRoom";
import { PlinthHost, ShelfLink } from "./Plinth";
import { ShelfPager, useShelfColumns } from "./ShelfPager";
import { RecordDetail } from "./RecordDetail";
import { formatNames, RecordArt } from "./RecordArt";

const filterLabels = {
	all: "All",
	cd: "CDs",
	vinyl: "Vinyl",
	mixed: "Mixed sets"
};

function Sleeve({
	record,
	priority,
	onOpen
}: {
	record: ShelfRecord;
	priority?: boolean;
	onOpen: (record: ShelfRecord) => void;
}) {
	return (
		<figure className="rr-sleeve" id={record.grail ? "grail" : undefined}>
			<div
				className={`rr-disc-art ${
					record.format === "cd" ? "rr-compact-disc" : ""
				}`}
				aria-hidden="true"
			>
				<i />
			</div>
			<button
				type="button"
				onClick={() => onOpen(record)}
				aria-label={`Explore ${record.title} by ${record.artist}`}
			>
				<RecordArt record={record} slot="hero" priority={priority} />
			</button>
			<figcaption>
				{record.grail && (
					<p className="rr-sleeve-note">
						The one that means the most.
					</p>
				)}
				<button type="button" onClick={() => onOpen(record)}>
					<strong>{record.title}</strong>
					<span>
						{record.artist} · {formatNames[record.format]}
					</span>
				</button>
			</figcaption>
		</figure>
	);
}

export function CollectionShowcase({
	catalogue,
	selections,
	initial
}: {
	catalogue: ShelfPayload[];
	selections: React.ReactNode;
	initial: ShelfFilters;
}) {
	const records = useMemo(
		() => catalogue.map(unpackShelfRecord),
		[catalogue]
	);
	const showListeningRoom =
		spotifyListeningRoomEnabled &&
		records.some(record => record.spotifyUrl);
	const [format, setFormat] = useState<Format>(initial.format);
	const [sort, setSort] = useState<Sort>(initial.sort);
	const [view, setView] = useState<"grid" | "list">(initial.view);
	const [query, setQuery] = useState(initial.query);
	const [anchor, setAnchor] = useState(0);
	const columns = useShelfColumns();
	const [listening, setListening] = useState<RoomState>();
	const [position, setPosition] = useState<Position | null>();
	const [selected, setSelected] = useState<ShelfRecord>();

	const [missingRecord, setMissingRecord] = useState(false);
	const favorite = records.find(record => record.grail);
	const feature =
		favorite ||
		records.find(record => record.featured) ||
		records.find(record => record.format === "vinyl") ||
		records[0];
	const counts = useMemo(
		() =>
			records.reduce<Record<Format, number>>(
				(total, record) => {
					total[record.format]++;
					return total;
				},
				{ all: records.length, vinyl: 0, cd: 0, mixed: 0 }
			),
		[records]
	);
	const { format: typedFormat, year, signed } = parseRecordQuery(query);
	const years = useMemo(() => {
		const values = new Set<string>();
		for (const r of records)
			if (r.year && /^\d{4}$/.test(r.year)) values.add(r.year);
		if (year) values.add(year);
		return [...values].sort().reverse();
	}, [records, year]);
	const yearFull =
		!year &&
		editRecordQuery(query, "year", "year:0000").length > queryLimit;
	const signedFull =
		!signed &&
		editRecordQuery(query, "signed", "signed").length > queryLimit;
	function search(value: string) {
		if (parseRecordQuery(value).format) {
			syncFormatLink("all");
			setFormat("all");
		}
		setQuery(value);
		setAnchor(0);
	}
	const filtered = useMemo(
		() => filterRecords(records, format, query, sort),
		[records, format, query, sort]
	);

	const { start, end, page, pages, size } = shelfPage(
		filtered.length,
		columns,
		anchor
	);
	const visible = useMemo(
		() => filtered.slice(start, end),
		[filtered, start, end]
	);
	const canReset =
		page > 1 ||
		query ||
		format !== "all" ||
		sort !== "shelf" ||
		view !== "grid";
	function switchPage(next: number) {
		setAnchor((next - 1) * size);
	}

	const selectedIndex = selected
		? filtered.findIndex(item => item.copyId === selected.copyId)
		: -1;
	const returnTo = useRef<string | null>(null);
	function moveRecord(delta: -1 | 1) {
		const index = selectedIndex + delta;
		const next = filtered[index];
		if (!next || selectedIndex < 0) return;
		// Moving within a dialog must not add another Back step.
		const state = history.state;
		const inShelf = state?.collectionDialog === selected?.id;
		history.replaceState(
			inShelf ? { ...state, collectionDialog: next.id } : state,
			"",
			"#record=" + encodeURIComponent(next.copyId)
		);
		returnTo.current = next.copyId;
		setAnchor(index);
		setSelected(next);
	}

	// Let native Back restoration finish before bringing an offscreen card
	// into view. Keep the original scroll offset when it is already visible.
	useLayoutEffect(() => {
		if (selected || !returnTo.current) return;
		const frame = requestAnimationFrame(() => {
			const index = visible.findIndex(
				item => item.copyId === returnTo.current
			);
			returnTo.current = null;
			const card = document.querySelectorAll<HTMLElement>(
				"#shelf-records .rr-record"
			)[index];
			if (!card || document.querySelector("dialog[open]")) return;
			card.focus({ preventScroll: true });
			const rect = card.getBoundingClientRect();
			const top = Math.max(
				0,
				document.querySelector(".site-header")?.getBoundingClientRect()
					.bottom ?? 0
			);
			if (rect.top < top || rect.bottom > window.innerHeight)
				card.scrollIntoView({ block: "center", behavior: "instant" });
		});
		return () => cancelAnimationFrame(frame);
	}, [selected, visible]);

	const openRecord = useCallback((record: ShelfRecord) => {
		returnTo.current = null;
		setMissingRecord(false);
		history.pushState(
			{ ...history.state, collectionDialog: record.id },
			"",
			`#record=${encodeURIComponent(record.id)}`
		);
		setSelected(record);
	}, []);
	const closeRecord = useCallback(() => {
		// Only traverse history when this dialog was opened from the shelf.
		if (selected && history.state?.collectionDialog === selected.id) {
			history.back();
			return;
		}
		if (location.hash.startsWith("#record=")) {
			history.replaceState(
				history.state,
				"",
				location.pathname + location.search
			);
		}
		setSelected(undefined);
		setMissingRecord(false);
	}, [selected]);
	const browseFormat = useCallback((value: Format) => {
		setFormat(value);
		setQuery("");
		setAnchor(0);
		document.getElementById("collection")?.scrollIntoView();
	}, []);
	useEffect(() => {
		function readHash(event?: HashChangeEvent) {
			// Old player bookmarks still reach the Spotify charts when the room is off.
			if (location.hash === "#listening" && !showListeningRoom)
				history.replaceState(history.state, "", "#spotify-listening");
			const hash = location.hash;
			if (hash.startsWith("#record=")) {
				let match: ShelfRecord | undefined;
				try {
					const id = decodeURIComponent(hash.slice(8));
					match = records.find(
						record => record.id === id || record.copyId === id
					);
				} catch {
					// A malformed escape should show the same message as a removed record.
				}
				setSelected(match);
				setMissingRecord(!match);
				return;
			}
			setSelected(undefined);
			setMissingRecord(false);
			// Returning to the shelf should retain its query, page and scroll position.
			if (event && new URL(event.oldURL).hash.startsWith("#record="))
				return;
			const legacy =
				hash === "#cds"
					? "cd"
					: hash === "#vinyl"
					? "vinyl"
					: hash === "#mixed"
					? "mixed"
					: null;
			if (legacy) {
				if (event || !new URLSearchParams(location.search).has("q"))
					browseFormat(legacy);
				else document.getElementById("collection")?.scrollIntoView();
			}
			if (hash === "#holy-grail")
				document.getElementById("grail")?.scrollIntoView();
			// The section may arrive after the browser's initial fragment jump
			// when the catalogue streams from the server.
			if (
				[
					"#collection",
					"#collection-history",
					"#selections",
					"#listening",
					"#spotify-listening"
				].includes(hash)
			)
				document.getElementById(hash.slice(1))?.scrollIntoView();
		}
		// Read the browser's entry once after the streamed catalogue hydrates.
		const controller = cancelOnInteraction();
		const frame = window.requestAnimationFrame(async () => {
			const { saved, interrupted } = takeShelfReload(controller.signal);
			if (saved) {
				setFormat(saved.format);
				setSort(saved.sort);
				setView(saved.view);
				setQuery(saved.query);
				const card =
					saved.anchor &&
					locateCopy(
						saved.anchor,
						filterRecords(
							records,
							saved.format,
							saved.query,
							saved.sort
						)
					);
				setListening(saved.listening);
				// Paging is transient. A refresh starts on the first page with
				// the URL's filters, preserving the reader's place below the shelf.
				setPosition(
					interrupted
						? null
						: { y: saved.y, card, below: saved.below }
				);
			} else releasePreview();
			if (interrupted) {
				controller.abort();
				return;
			}
			if (location.hash.startsWith("#record=")) readHash();
			else if (!saved && location.hash) {
				// Fonts can change the height of every row above a shared link.
				await document.fonts.ready;
				if (!controller.signal.aborted) readHash();
			}
			controller.abort();
		});
		window.addEventListener("hashchange", readHash);
		return () => {
			window.cancelAnimationFrame(frame);
			controller.abort();
			window.removeEventListener("hashchange", readHash);
		};
	}, [records, browseFormat, showListeningRoom]);
	useLayoutEffect(() => {
		if (position === null) releasePreview();
		else if (position)
			return restorePosition(position.y, position.card, position.below);
	}, [position]);
	// Only replace the current shelf entry. Opening a record or Plinth still
	// creates a separate history entry, and Back returns to the filtered results.
	useEffect(() => {
		const url = new URL(location.href);
		setFilters(url.searchParams, { query, format, sort, view });
		if (url.href !== location.href)
			history.replaceState(history.state, "", url);
	}, [query, format, sort, view]);

	useEffect(
		() =>
			trackShelf(
				{ format, sort, view, query, listening },
				visible,
				start
			),
		[format, sort, view, query, listening, visible, start]
	);
	function reset() {
		syncFormatLink("all");
		setQuery("");
		setFormat("all");
		setSort("shelf");
		setView("grid");
		setAnchor(0);
	}
	function pick(pool: ShelfRecord[]) {
		if (pool.length)
			openRecord(pool[Math.floor(Math.random() * pool.length)]);
	}
	return (
		<div className="rr-room" id="physical-media">
			<PlinthHost />
			{missingRecord && (
				<p className="site-shell rr-missing" role="status">
					This record is unavailable.{" "}
					<button
						type="button"
						className="rr-link-button"
						onClick={() => {
							closeRecord();
							document
								.getElementById("collection")
								?.scrollIntoView();
						}}
					>
						Browse the shelves
					</button>
				</p>
			)}
			<section className="rr-hero rr-section" aria-labelledby="rr-title">
				<div className="rr-hero-main">
					<div>
						<h1 id="rr-title">
							<span className="rr-signature pohhu-wordmark">
								$.pohhu¥
							</span>{" "}
							Media collection
						</h1>
						<p className="rr-inventory">
							{(["cd", "vinyl", "mixed"] as const).map(key => {
								const count = counts[key];
								if (key === "mixed" && !count) return null;
								const label =
									key === "vinyl"
										? "vinyl record"
										: key === "mixed"
										? "mixed set"
										: "CD";
								return (
									<a
										key={key}
										href={"#" + formatAnchors[key]}
										onClick={() => browseFormat(key)}
									>
										<strong>{count}</strong> {label}
										{count === 1 ? "" : "s"}
									</a>
								);
							})}
							<a
								href="#collection-history"
								className="rr-count-history"
								aria-label="Collection history"
							>
								<svg
									viewBox="0 0 20 18"
									width={18}
									height={16}
									aria-hidden="true"
									fill="none"
									stroke="currentColor"
									strokeWidth="1.7"
									strokeLinejoin="round"
									strokeLinecap="round"
								>
									<path d="M1 15h18M2 11h5V7h5V3h6" />
								</svg>
								History
							</a>
						</p>
						<nav
							aria-label="Collection sections"
							className="rr-index"
						>
							<ShelfLink />
							<a href="#collection">
								Browse records
								<ArrowDownIcon
									aria-hidden="true"
									width={16}
									height={16}
								/>
							</a>
							<Link href="/records/artists" prefetch={false}>
								Artists
								<ArrowUpRightIcon
									aria-hidden="true"
									width={16}
									height={16}
								/>
							</Link>
							{showListeningRoom && (
								<a href="#listening">Listening room</a>
							)}
							<a href="#spotify-listening">
								Listening history
								<ArrowDownIcon
									aria-hidden="true"
									width={16}
									height={16}
								/>
							</a>
						</nav>
					</div>
					{feature && (
						<Sleeve record={feature} onOpen={openRecord} priority />
					)}
				</div>
			</section>
			<section
				id="collection"
				className="rr-section relative"
				aria-labelledby="rr-catalogue-title"
			>
				{/* Native and scripted format links should land at the same heading. */}
				{Object.values(formatAnchors).map(id => (
					<span
						key={id}
						id={id}
						aria-hidden="true"
						className="absolute top-0"
						style={{ scrollMarginTop: "inherit" }}
					/>
				))}
				<div className="rr-shelf-head">
					<div className="rr-shelf-title">
						<h2
							id="rr-catalogue-title"
							className="rr-heading"
							tabIndex={-1}
						>
							The shelves
						</h2>
						{canReset && (
							<button
								type="button"
								className="rr-reset"
								onClick={() => {
									reset();
									document
										.getElementById("rr-catalogue-title")
										?.focus({ preventScroll: true });
								}}
							>
								<ArrowPathIcon
									width={16}
									height={16}
									aria-hidden="true"
								/>
								Reset shelf
							</button>
						)}
					</div>
					<div className="rr-shelf-actions">
						<CopyLink
							key={JSON.stringify([format, sort, view, query])}
							label="Copy shelf link"
							className="rr-shelf-share"
							icon={
								<LinkIcon
									width={18}
									height={18}
									aria-hidden="true"
								/>
							}
							href={shelfPath({ format, sort, view, query })}
						/>
						{filtered.length > 0 && (
							<button
								type="button"
								className="rr-shuffle"
								onClick={() => pick(filtered)}
							>
								<svg
									aria-hidden="true"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									strokeWidth="1.8"
									width="19"
									height="19"
									strokeLinecap="round"
									strokeLinejoin="round"
								>
									<path d="M3 6h2c6 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-4m4-5c1.6-2 2.8-3 4-3h3m-3-3 3 3-3 3" />
								</svg>
								Lucky dip
							</button>
						)}
					</div>
				</div>
				<div className="rr-tools">
					<div
						className="rr-formats"
						role="group"
						aria-label="Filter by format"
					>
						{formats
							.filter(key => key !== "mixed" || counts.mixed > 0)
							.map(key => (
								<button
									type="button"
									key={key}
									aria-pressed={
										(typedFormat ?? format) === key
									}
									onClick={() => {
										syncFormatLink(key);
										if (typedFormat)
											setQuery(
												editRecordQuery(query, "format")
											);
										setFormat(key);
										setAnchor(0);
									}}
								>
									{filterLabels[key]}{" "}
									<span>{counts[key]}</span>
								</button>
							))}
					</div>
					<label className="rr-search">
						<MagnifyingGlassIcon
							width={19}
							height={19}
							aria-hidden="true"
						/>
						<span className="rr-sr">Find an artist or record</span>
						<input
							type="search"
							placeholder="Artist, title, pressing or country"
							maxLength={queryLimit}
							value={query}
							aria-describedby="rr-search-help"
							onChange={event => search(event.target.value)}
						/>
					</label>
					<label className="rr-sort">
						<span className="rr-sr">Sort collection</span>
						<select
							value={sort}
							onChange={event => {
								setSort(event.target.value as Sort);
								setAnchor(0);
							}}
						>
							<option value="shelf">Shelf order</option>
							<option value="artist">Artist A–Z</option>
							<option value="title">Title A–Z</option>
							<option value="new">Newest first</option>
							<option value="old">Oldest first</option>
						</select>
						<ChevronDownIcon
							width={18}
							height={18}
							aria-hidden="true"
						/>
					</label>
					<div
						className="rr-view-group"
						role="group"
						aria-label="Collection display"
					>
						{(["grid", "list"] as const).map(mode => (
							<button
								type="button"
								key={mode}
								title={
									mode === "grid"
										? "Cover gallery"
										: "Compact index"
								}
								aria-label={
									mode === "grid"
										? "Cover gallery"
										: "Compact index"
								}
								aria-pressed={view === mode}
								onClick={() => setView(mode)}
							>
								<svg
									aria-hidden="true"
									viewBox="0 0 24 24"
									width="18"
									height="18"
									fill="none"
									stroke="currentColor"
									strokeWidth="1.7"
								>
									{mode === "grid" ? (
										<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z" />
									) : (
										<path d="M3 5h2m3 0h13M3 12h2m3 0h13M3 19h2m3 0h13" />
									)}
								</svg>
							</button>
						))}
					</div>
				</div>
				<p id="rr-search-help" className="rr-sr">
					Combine words and filters, for example format:vinyl
					year:2024 signed. Year refers to the album year.
				</p>
				<div className="rr-results rr-shelf-results" tabIndex={-1}>
					<div
						role="group"
						aria-label="Album year and signature"
						className="rr-refine"
					>
						<label className="rr-sort" data-active={!!year}>
							<CalendarDaysIcon
								width={17}
								height={17}
								aria-hidden="true"
							/>
							<select
								aria-label="Album year"
								disabled={yearFull}
								value={year ?? ""}
								onChange={event => {
									const value = event.target.value;
									search(
										editRecordQuery(
											query,
											"year",
											value && "year:" + value
										)
									);
								}}
							>
								<option value="">All years</option>
								{years.map(y => (
									<option value={y} key={y}>
										{y}
									</option>
								))}
							</select>
							<ChevronDownIcon
								width={16}
								height={16}
								aria-hidden="true"
							/>
						</label>
						<button
							type="button"
							aria-pressed={signed}
							disabled={signedFull}
							onClick={() =>
								search(
									editRecordQuery(
										query,
										"signed",
										signed ? "" : "signed"
									)
								)
							}
						>
							{signed ? (
								<CheckIcon
									width={17}
									height={17}
									aria-hidden="true"
								/>
							) : (
								<PencilIcon
									width={16}
									height={16}
									aria-hidden="true"
								/>
							)}
							Signed
						</button>
						{(yearFull || signedFull) && (
							<span>Shorten the search to add more filters.</span>
						)}
					</div>
					<p role="status" aria-atomic="true">
						{pages > 1 && (
							<>
								{start + 1}–{end} of{" "}
							</>
						)}
						{filtered.length}{" "}
						<span>
							{filtered.length === 1 ? "record" : "records"}
						</span>
					</p>
					<ShelfPager
						label="Shelf pages above records"
						page={page}
						pages={pages}
						onPage={switchPage}
					/>
				</div>
				{filtered.length ? (
					<ul
						id="shelf-records"
						className={`rr-catalogue rr-${view}`}
					>
						{visible.map(record => (
							<li key={record.copyId}>
								<a
									href={recordPath(record)}
									className="rr-record"
									onClick={event => {
										if (
											event.button !== 0 ||
											event.metaKey ||
											event.ctrlKey ||
											event.altKey ||
											event.shiftKey
										)
											return;
										event.preventDefault();
										openRecord(record);
									}}
								>
									<span className="rr-record-cover">
										<RecordArt
											record={record}
											slot={view}
										/>
									</span>
									<span className="rr-record-meta">
										<span
											className={`rr-tag rr-tag-${record.format}`}
										>
											{formatNames[record.format]}
										</span>
										<span>{record.year}</span>
									</span>
									<strong>{record.title}</strong>
									<span className="rr-record-artist">
										{record.artist}
									</span>
								</a>
								<ShelfLink record={record} compact />
							</li>
						))}
					</ul>
				) : (
					<div className="rr-empty">
						<h3>
							{records.length
								? "No matching records."
								: "The shelf is empty."}
						</h3>
						{records.length > 0 && (
							<button
								className="rr-link-button"
								type="button"
								onClick={reset}
							>
								Show the whole collection
							</button>
						)}
					</div>
				)}
				{pages > 1 && (
					<div className="rr-page-end">
						<ShelfPager
							label="Shelf pages below records"
							page={page}
							pages={pages}
							onPage={switchPage}
						/>
					</div>
				)}
			</section>
			{selections}
			<CollectionHistory counts={counts} records={records} />
			{showListeningRoom && (
				<LazyListeningRoom
					records={records}
					state={listening}
					onChange={setListening}
				/>
			)}
			<section
				id="spotify-listening"
				className="rr-section rr-rankings"
				aria-labelledby="spotify-listening-heading"
			>
				<SpotifyListeningSection records={records} />
			</section>
			<section
				className="rr-manifesto rr-section"
				aria-labelledby="rr-manifesto-title"
			>
				<h2 id="rr-manifesto-title">
					You will own <span>something.</span>
					<br />
					And be happy.
				</h2>
				<a className="rr-button rr-dark-button" href="#collection">
					Back to the shelves
				</a>
				<Link prefetch={false} href="/records" className="rr-button">
					Full record index
				</Link>
			</section>
			{selected && (
				<RecordDetail
					record={selected}
					position={selectedIndex}
					total={filtered.length}
					onMove={moveRecord}
					versions={editions(records, selected)}
					onClose={closeRecord}
				/>
			)}
		</div>
	);
}
