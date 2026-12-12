export const formats = ["all", "vinyl", "cd", "mixed"] as const;
export type Format = (typeof formats)[number];
const sorts = ["shelf", "artist", "title", "new", "old"] as const;
export type Sort = (typeof sorts)[number];

export type RoomState = {
	format: Format;
	query: string;
	limit: number;
	chosen?: string;
	playerOpen?: boolean;
};

type Shelf = {
	listening?: RoomState;
	format: Format;
	sort: Sort;
	view: "grid" | "list";
	query: string;
	limit: number;
};

export const pageSize = 24;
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

export const storageKey = "nigol:physical-media:reload";

// Keep the anchor shareable at its destination. Once the reader moves away,
// retire only our section links, never a record permalink or another fragment.
function clearStaleAnchor() {
	const hash = location.hash;
	if (!hash || document.fonts.status === "loading") return;
	let id = hash.slice(1);
	if (["cds", "vinyl", "mixed"].includes(id)) id = "collection";
	if (id === "holy-grail") id = "grail";
	if (!["collection", "listening", "spotify-listening", "grail"].includes(id))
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
function measureLayout(shelf: Shelf) {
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
			shelf.limit > pageSize,
		left: box.left - view.left,
		top: box.top - view.top,
		tiles
	};
}

export function trackShelf(shelf: Shelf) {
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
			sessionStorage.setItem(
				storageKey,
				JSON.stringify({
					...shelf,
					layout: measureLayout(shelf),
					url: location.href,
					y: window.scrollY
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
export function takeReloadPosition(): (Shelf & { y: number }) | undefined {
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
			formats.includes(saved.format) &&
			sorts.includes(saved.sort) &&
			(saved.view === "grid" || saved.view === "list") &&
			typeof saved.query === "string" &&
			Number.isSafeInteger(saved.limit) &&
			saved.limit > 0 &&
			(saved.listening === undefined || validRoom(saved.listening))
		)
			return saved;
	} catch {
		// Ignore unavailable storage and invalid snapshots.
	}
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

export function restorePosition(y: number) {
	const controller = cancelOnInteraction();
	const sheet =
		document.querySelector<HTMLStyleElement>("#shelf-preview")?.sheet;
	const stop = () => controller.abort();
	controller.signal.addEventListener("abort", () => {
		if (sheet) sheet.disabled = true;
	});
	// The initial chart grid now occupies its final size. Correct only when
	// native restoration couldn't reach the saved position before hydration.
	const align = () => {
		if (Math.abs(window.scrollY - y) >= 1)
			window.scrollTo({ top: y, behavior: "instant" });
	};
	align();
	document.fonts.ready.then(() => {
		if (controller.signal.aborted) return;
		stop();
		align();
	});
	return stop;
}
