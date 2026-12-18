import { readTone } from "../../lib/coverColours";
import {
	formats,
	sorts,
	type Format,
	type Sort,
	type ShelfFilters
} from "../../lib/catalogue";
export { formats, type Format, type Sort };

export type RoomState = {
	format: Format;
	query: string;
	limit: number;
	chosen?: string;
	playerOpen?: boolean;
};

type Shelf = ShelfFilters & { listening?: RoomState };

type Copy = { copyId: string };
type ShelfAnchor = Copy & { offset: number };
export type Position = {
	y: number;
	below?: number;
	card?: { index: number; offset: number };
};

export const formatAnchors = { cd: "cds", vinyl: "vinyl", mixed: "mixed" };

export function syncFormatLink(format: Format) {
	if (!Object.values(formatAnchors).includes(location.hash.slice(1))) return;
	const fragment = format === "all" ? "" : "#" + formatAnchors[format];
	history.replaceState(
		history.state,
		"",
		location.pathname + location.search + fragment
	);
}

function validRoom(value: RoomState) {
	return (
		value &&
		formats.includes(value.format) &&
		typeof value.query === "string" &&
		Number.isSafeInteger(value.limit) &&
		value.limit > 0 &&
		(value.chosen === undefined || typeof value.chosen === "string") &&
		(value.playerOpen === undefined ||
			typeof value.playerOpen === "boolean")
	);
}

export const storageKey = "nigol:physical-media:reload:v2";

// Keep the anchor shareable at its destination. Once the reader moves away,
// retire only our section links, never a record permalink or another fragment.
function clearStaleAnchor() {
	const hash = location.hash;
	if (!hash || document.fonts.status === "loading") return;
	let id = hash.slice(1);
	if (["cds", "vinyl", "mixed"].includes(id)) id = "collection";
	if (id === "holy-grail") id = "grail";
	if (
		![
			"collection",
			"collection-history",
			"selections",
			"listening",
			"spotify-listening",
			"grail"
		].includes(id)
	)
		return;

	const target = document.getElementById(id);
	if (!target) return;
	const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
	const max = document.documentElement.scrollHeight - window.innerHeight;
	const destination = Math.max(
		0,
		Math.min(
			max,
			window.scrollY + target.getBoundingClientRect().top - margin
		)
	);
	if (Math.abs(window.scrollY - destination) > 8)
		history.replaceState(
			history.state,
			"",
			location.pathname + location.search
		);
}

// Save the dimensions that can change when web fonts replace the fallback
// font. Custom shelves need neutral placeholders until React applies filters.
function measureLayout(shelf: Shelf, pageStart: number) {
	if (!window.scrollY) return;
	const room = document.getElementById("physical-media");
	const section = document.getElementById("collection");
	if (!room || !section) return;
	const view = room.getBoundingClientRect();
	const box = section.getBoundingClientRect();
	const grid = section.querySelector(".rr-grid");
	const tiles = Array.from(
		room.querySelectorAll(
			".rr-record-cover, .rr-play-list img, .rr-deck, .physical-media-spotify .aspect-square"
		)
	)
		.map(el => el.getBoundingClientRect())
		.filter(
			rect =>
				rect.bottom > 0 &&
				rect.top < window.innerHeight &&
				rect.right > 0 &&
				rect.left < window.innerWidth
		)
		.map(rect => [
			rect.left - view.left,
			rect.top - view.top,
			rect.width,
			rect.height
		]);
	return {
		width: window.innerWidth,
		height: view.height,
		header: document.querySelector(".site-header")?.getBoundingClientRect()
			.height,
		shelf: box.height,
		listening: room
			.querySelector(".rr-listening-content")
			?.getBoundingClientRect().height,
		rows: grid
			? getComputedStyle(grid).gridTemplateRows.split(" ").map(parseFloat)
			: [],
		headings: Array.from(
			room.querySelectorAll("#spotify-listening h3"),
			el => el.getBoundingClientRect().height
		),
		custom:
			shelf.format !== "all" ||
			!!shelf.query ||
			shelf.view !== "grid" ||
			shelf.sort !== "shelf" ||
			pageStart > 0,
		left: box.left - view.left,
		top: box.top - view.top,
		tiles
	};
}

// Measure only at pagehide. Prefer the visible row closest to the header.
// On wide shelves the first copy in the row is the reading anchor.
function visibleCopy(records: Copy[]): ShelfAnchor | undefined {
	if (!records.length || !window.scrollY) return;
	// The mobile header scrolls out of view, while desktop keeps it pinned.
	const top = Math.max(
		0,
		document.querySelector(".site-header")?.getBoundingClientRect()
			.bottom ?? 0
	);
	let closest: ShelfAnchor | undefined;
	const cards = document.querySelectorAll(".rr-catalogue .rr-record");
	for (let i = 0; i < cards.length; i++) {
		const box = cards[i].getBoundingClientRect();
		if (box.top > top + 128) break;
		if (box.bottom <= top || !records[i]) continue;
		if (
			!closest ||
			Math.abs(box.top - top) < Math.abs(closest.offset - top)
		)
			closest = {
				copyId: records[i].copyId,
				offset: box.top
			};
	}
	return closest;
}

export function trackShelf(shelf: Shelf, records: Copy[] = [], pageStart = 0) {
	// Wheel scrolling can omit scrollend even in browsers that expose it.
	// Wait for a quiet frame so a pause mid-navigation keeps the link.
	let timer: number;
	let frame: number;
	function cancelCheck() {
		window.clearTimeout(timer);
		window.cancelAnimationFrame(frame);
	}
	function onScrollFallback() {
		const hash = location.hash;
		if (!hash) return;
		cancelCheck();
		timer = window.setTimeout(() => {
			frame = window.requestAnimationFrame(() => {
				if (location.hash === hash) clearStaleAnchor();
			});
		}, 200);
	}
	function save() {
		try {
			const section = document.getElementById("collection");
			const box = section?.getBoundingClientRect();
			const restart =
				pageStart > 0 && box && box.top < 0 && box.bottom > 0;
			const margin = section
				? parseFloat(getComputedStyle(section).scrollMarginTop) || 0
				: 0;
			// A later page may end after only one row. Preserve the charts'
			// offset from the end of the shelf when page one replaces it.
			const below = box && box.bottom <= 0 ? box.bottom : undefined;
			sessionStorage.setItem(
				storageKey,
				JSON.stringify({
					...shelf,
					layout: measureLayout(shelf, pageStart),
					anchor: pageStart ? undefined : visibleCopy(records),
					below,
					url: location.href,
					y: restart
						? Math.max(0, window.scrollY + box.top - margin)
						: window.scrollY
				})
			);
		} catch {
			// Native restoration still works if browser storage is disabled.
		}
	}
	window.addEventListener("scrollend", clearStaleAnchor);
	window.addEventListener("scroll", onScrollFallback, { passive: true });
	window.addEventListener("pagehide", save);
	return () => {
		cancelCheck();
		window.removeEventListener("scrollend", clearStaleAnchor);
		window.removeEventListener("scroll", onScrollFallback);
		window.removeEventListener("pagehide", save);
	};
}

// Consume the snapshot once. Opening a shared URL must still follow its link.
export function takeReloadPosition():
	| (Shelf & { y: number; below?: number; anchor?: ShelfAnchor })
	| undefined {
	try {
		const raw = sessionStorage.getItem(storageKey);
		if (!raw) return;
		sessionStorage.removeItem(storageKey);
		const navigation = performance.getEntriesByType("navigation")[0] as
			| PerformanceNavigationTiming
			| undefined;
		if (
			navigation?.type !== "reload" ||
			new URL(navigation.name).pathname !== location.pathname
		)
			return;
		const saved = JSON.parse(raw);
		if (
			saved?.url === location.href &&
			Number.isFinite(saved.y) &&
			saved.y >= 0 &&
			(saved.anchor === undefined ||
				(typeof saved.anchor?.copyId === "string" &&
					Number.isFinite(saved.anchor.offset))) &&
			formats.includes(saved.format) &&
			sorts.includes(saved.sort) &&
			(saved.view === "grid" ||
				saved.view === "list" ||
				saved.view === "wall") &&
			(saved.colour === undefined ||
				(saved.view === "wall" && readTone(saved.colour))) &&
			typeof saved.query === "string" &&
			(saved.below === undefined ||
				(Number.isFinite(saved.below) && saved.below <= 0)) &&
			(saved.listening === undefined || validRoom(saved.listening))
		)
			return saved;
	} catch {
		// Ignore unavailable storage and invalid snapshots.
	}
}

// An interrupted restore still needs the saved shelf, just without a scroll.
export function takeShelfReload(signal: AbortSignal) {
	const saved = takeReloadPosition();
	const interrupted = finishPreviewWatch() || signal.aborted;
	return { saved, interrupted };
}

export function releasePreview() {
	const sheet =
		document.querySelector<HTMLStyleElement>("#shelf-preview")?.sheet;
	if (sheet) sheet.disabled = true;
}

// The inline preview can see a gesture before React attaches listeners.
export function finishPreviewWatch() {
	const preview = document.getElementById("shelf-preview") as
		| (HTMLStyleElement & { watch?: AbortController })
		| null;
	if (!preview?.watch) return false;
	const interrupted = preview.watch.signal.aborted;
	preview.watch.abort();
	delete preview.watch;
	return interrupted;
}

// A new gesture or link always wins over a pending jump.
export function cancelOnInteraction() {
	const controller = new AbortController();
	for (const event of [
		"wheel",
		"touchstart",
		"pointerdown",
		"keydown",
		"hashchange"
	])
		window.addEventListener(event, () => controller.abort(), {
			passive: true,
			signal: controller.signal
		});
	return controller;
}

// Resolve against the new filtered order. A copy can move into another batch.
export function locateCopy(anchor: ShelfAnchor | undefined, records: Copy[]) {
	if (!anchor) return;
	const index = records.findIndex(record => record.copyId === anchor.copyId);
	if (index >= 0) return { index, offset: anchor.offset };
}

// Chromium may apply the navigation's original scroll offset again when
// slow cover images finish loading. Once the shelf takes over, suppress only
// this pending native restoration. Return control for future history entries.
function holdNativeRestore() {
	if (
		document.readyState === "complete" ||
		history.scrollRestoration !== "auto"
	)
		return;
	history.scrollRestoration = "manual";
	const pending = new AbortController();
	const release = () => {
		if (pending.signal.aborted) return;
		pending.abort();
		history.scrollRestoration = "auto";
	};
	window.addEventListener(
		"load",
		() => window.requestAnimationFrame(release),
		{ once: true, signal: pending.signal }
	);
	window.addEventListener("pagehide", release, {
		once: true,
		signal: pending.signal
	});
	return release;
}

export function restorePosition(
	y: number,
	card?: Position["card"],
	below?: number
) {
	const controller = cancelOnInteraction();
	const release =
		card || below !== undefined ? holdNativeRestore() : undefined;
	const sheet =
		document.querySelector<HTMLStyleElement>("#shelf-preview")?.sheet;
	const stop = () => controller.abort();
	controller.signal.addEventListener("abort", releasePreview);
	// The initial chart grid now occupies its final size. Correct only when
	// native restoration couldn't reach the saved position before hydration.
	const align = () => {
		const element =
			card &&
			document.querySelectorAll(".rr-catalogue .rr-record")[card.index];
		const bottom =
			below !== undefined
				? document.getElementById("collection")?.getBoundingClientRect()
						.bottom
				: undefined;
		const target =
			below !== undefined && bottom !== undefined
				? window.scrollY + bottom - below
				: card && element
				? window.scrollY +
				  element.getBoundingClientRect().top -
				  card.offset
				: y;
		if (Math.abs(window.scrollY - target) >= 1)
			window.scrollTo({ top: target, behavior: "instant" });
	};
	// A moved copy may be clipped to the previous height until the preview releases.
	if (!card || !sheet || sheet.disabled) align();
	document.fonts.ready.then(() => {
		if (controller.signal.aborted) return;
		stop();
		align();
	});
	return () => {
		stop();
		release?.();
	};
}
