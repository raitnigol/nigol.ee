export const formats = ["all", "vinyl", "cd", "mixed"] as const;
export type Format = (typeof formats)[number];
const sorts = ["shelf", "artist", "title", "new", "old"] as const;
export type Sort = (typeof sorts)[number];

type Shelf = {
	format: Format;
	sort: Sort;
	view: "grid" | "list";
	query: string;
	limit: number;
};

const storageKey = "nigol:physical-media:reload";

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
			saved.limit > 0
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
	const room = document.getElementById("physical-media");
	if (!room) return;
	const controller = cancelOnInteraction();
	const stop = () => controller.abort();
	const timeout = window.setTimeout(stop, 10000);

	// Reaching the temporary bottom activates the lazy charts. Retry only
	// when the layout grows, and release control as soon as it settles.
	const observer = new ResizeObserver(() => {
		window.scrollTo({ top: y, behavior: "instant" });
		if (
			Math.abs(window.scrollY - y) < 1 &&
			!room.querySelector('#spotify-listening [aria-busy="true"]')
		) {
			stop();
		}
	});
	observer.observe(room);
	controller.signal.addEventListener("abort", () => {
		observer.disconnect();
		window.clearTimeout(timeout);
	});
	return stop;
}
