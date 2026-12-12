import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { runInNewContext } from "node:vm";
import { renderToStaticMarkup } from "react-dom/server";
import CollectionLayout from "../src/app/physical-media/layout";
import {
	finishPreviewWatch,
	storageKey,
	restorePosition,
	syncFormatLink,
	takeReloadPosition,
	trackShelf
} from "../src/components/collection/collectionPosition";

const shelf = {
	format: "cd",
	query: "jazz",
	sort: "artist",
	view: "list",
	limit: 48
} as const;

function collection(t: TestContext) {
	const location = new URL(
		"https://www.nigol.ee/physical-media?q=a#spotify-listening"
	);
	const window = Object.assign(new EventTarget(), {
		scrollY: 3000,
		scrollTo({ top }: { top: number }) {
			this.scrollY = top;
		},
		requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0),
		cancelAnimationFrame: clearTimeout,
		innerHeight: 900,
		setTimeout,
		clearTimeout
	});
	const state = { entry: 42 };
	const storage = new Map<string, string>();
	const navigation = { name: location.href, type: "reload" };
	t.mock.method(performance, "getEntriesByType", () => [navigation]);

	const rules: string[] = [];
	const sheet = {
		disabled: false,
		cssRules: rules,
		insertRule: (rule: string) => rules.push(rule)
	};
	const preview = { sheet };
	const globals = {
		window,
		location,
		document: {
			fonts: { status: "loaded", ready: Promise.resolve() },
			querySelector: () => preview,
			documentElement: { scrollHeight: 6000 },
			getElementById: (id: string) =>
				id === "shelf-preview"
					? preview
					: id === "spotify-listening"
					? {
							getBoundingClientRect: () => ({
								top: 3084 - window.scrollY
							})
					  }
					: null
		},
		getComputedStyle: () => ({ scrollMarginTop: "84px" }),
		history: {
			state,
			replaceState(data: unknown, _: string, url: string) {
				assert.equal(data, state);
				location.href = new URL(url, location).href;
			}
		},
		sessionStorage: {
			getItem: storage.get.bind(storage),
			setItem: storage.set.bind(storage),
			removeItem: storage.delete.bind(storage)
		}
	};
	for (const [key, value] of Object.entries(globals)) {
		const previous = Object.getOwnPropertyDescriptor(globalThis, key);
		Object.defineProperty(globalThis, key, { configurable: true, value });
		t.after(() => {
			if (previous) Object.defineProperty(globalThis, key, previous);
			else Reflect.deleteProperty(globalThis, key);
		});
	}
	const stop = trackShelf(shelf);
	return { window, location, navigation, sheet, stop };
}

test("scrolling away retires the section link but preserves record links and the query", t => {
	const { window, location, stop } = collection(t);
	function scroll(y: number) {
		window.scrollY = y;
		window.dispatchEvent(new Event("scrollend"));
	}
	scroll(3000);
	assert.equal(location.hash, "#spotify-listening");
	scroll(1400);
	assert.equal(location.hash, "");
	assert.equal(location.search, "?q=a");
	location.hash = "#record=copy-1";
	scroll(1500);
	assert.equal(location.hash, "#record=copy-1");
	stop();
});

test("wheel scrolling without a scrollend event also clears the section", async t => {
	const { window, location, stop } = collection(t);
	window.scrollY = 5000;
	window.dispatchEvent(new Event("scroll"));
	await new Promise(resolve => setTimeout(resolve, 300));
	assert.equal(location.hash, "");
	stop();
});

test("only a reload of the same URL can consume the shelf and position once", t => {
	const { window, location, navigation, stop } = collection(t);
	const save = () => window.dispatchEvent(new Event("pagehide"));
	save();
	assert.deepEqual(takeReloadPosition(), {
		...shelf,
		url: location.href,
		y: 3000
	});
	assert.equal(takeReloadPosition(), undefined);
	save();
	location.hash = "#collection";
	assert.equal(takeReloadPosition(), undefined);
	save();
	navigation.type = "navigate";
	assert.equal(takeReloadPosition(), undefined);
	stop();
	navigation.type = "reload";
	save();
	assert.equal(takeReloadPosition(), undefined);
});

test("an already restored viewport stays still as fonts settle", async t => {
	const { window, sheet, stop } = collection(t);
	const scroll = t.mock.method(window, "scrollTo");
	restorePosition(window.scrollY);
	await document.fonts.ready;
	assert.equal(scroll.mock.callCount(), 0);
	assert.ok(sheet.disabled);
	stop();
});

test("interaction releases the preview and prevents late positioning", async t => {
	const { window, sheet, stop } = collection(t);
	restorePosition(4200);
	assert.equal(window.scrollY, 4200);
	window.dispatchEvent(new Event("wheel"));
	window.scrollY = 3900;
	await document.fonts.ready;
	assert.ok(sheet.disabled);
	assert.equal(window.scrollY, 3900);
	stop();
});

test("filter buttons update only format fragments, without losing the URL query", t => {
	const { location, stop } = collection(t);
	location.hash = "#cds";
	syncFormatLink("vinyl");
	assert.equal(location.hash, "#vinyl");
	syncFormatLink("all");
	assert.equal(location.hash, "");
	assert.equal(location.search, "?q=a");
	for (const hash of [
		"#collection",
		"#record=my-copy",
		"#spotify-listening",
		"#other"
	]) {
		location.hash = hash;
		syncFormatLink("cd");
		assert.equal(location.hash, hash);
	}
	stop();
});

test("reload retains the listening room independently of the shelf", t => {
	const { window, stop } = collection(t);
	stop();
	const listening = {
		format: "vinyl",
		query: "blue",
		limit: 13,
		chosen: "copy-4",
		playerOpen: true
	} as const;
	const finish = trackShelf({ ...shelf, listening });
	window.dispatchEvent(new Event("pagehide"));
	const saved = takeReloadPosition();
	assert.deepEqual(saved?.listening, listening);
	assert.equal(saved?.query, "jazz");
	assert.equal(saved?.limit, 48);
	finish();
});

test("invalid saved listening room controls cannot break hydration", t => {
	const { window, stop } = collection(t);
	stop();
	const finish = trackShelf({
		...shelf,
		listening: { format: "all", query: "", limit: -1 }
	});
	window.dispatchEvent(new Event("pagehide"));
	assert.equal(takeReloadPosition(), undefined);
	finish();
});

test("a moved copy restores its own offset and a removed one falls back to scroll Y", async t => {
	const { locateCopy } = await import(
		"../src/components/collection/collectionPosition"
	);
	const { window, stop } = collection(t);
	const anchor = { copyId: "second", offset: 96 };
	const records = [{ copyId: "first" }, { copyId: "second" }];
	const card = locateCopy(anchor, records);
	assert.deepEqual(card, { index: 1, offset: 96 });
	assert.deepEqual(locateCopy(anchor, records.slice().reverse()), {
		index: 0,
		offset: 96
	});
	let top = 1600;
	Object.assign(document, {
		querySelectorAll: () => [
			null,
			{ getBoundingClientRect: () => ({ top: top - window.scrollY }) }
		]
	});
	restorePosition(3000, card);
	assert.equal(window.scrollY, 3000);
	top = 1640;
	await document.fonts.ready;
	assert.equal(window.scrollY, 1544);
	restorePosition(3000, locateCopy(anchor, records.slice(0, 1)));
	await document.fonts.ready;
	assert.equal(window.scrollY, 3000);
	stop();
});

test("a late load cannot replace a restored card or override a new gesture", async t => {
	const { window, stop } = collection(t);
	Object.assign(document, {
		readyState: "interactive",
		querySelectorAll: () => [
			{ getBoundingClientRect: () => ({ top: 2000 - window.scrollY }) }
		]
	});
	Object.assign(history, { scrollRestoration: "auto" });
	const cleanup = restorePosition(3000, { index: 0, offset: 100 });
	await document.fonts.ready;
	assert.equal(window.scrollY, 1900);
	assert.equal(history.scrollRestoration, "manual");
	window.dispatchEvent(new Event("touchstart"));
	window.scrollY = 1600;
	window.dispatchEvent(new Event("load"));
	await new Promise(resolve => setTimeout(resolve, 10));
	assert.equal(window.scrollY, 1600);
	assert.equal(history.scrollRestoration, "auto");
	cleanup();
	stop();
});

function changedWidthReload(t: TestContext) {
	const { window, sheet, stop } = collection(t);
	stop();
	let release = () => {};
	t.mock.method(window, "setTimeout", (fn: () => void) => {
		release = fn;
		return 0;
	});
	sessionStorage.setItem(
		storageKey,
		JSON.stringify({
			...shelf,
			url: location.href,
			y: 2300,
			layout: { width: 1363 },
			anchor: { copyId: "one", offset: 94 }
		})
	);
	const html = renderToStaticMarkup(CollectionLayout({ children: null }));
	const source = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
	assert.ok(source);
	runInNewContext(source, {
		performance,
		sessionStorage,
		location,
		document,
		window,
		AbortController,
		innerWidth: 390
	});
	assert.ok(sheet.cssRules.includes("#shelf-reflow{display:grid}"));
	return { window, sheet, release };
}

test("a wheel event before hydration cancels the reload preview and the pending jump", t => {
	const { window, sheet } = changedWidthReload(t);
	window.dispatchEvent(new Event("wheel"));
	assert.equal(sheet.disabled, true);
	assert.equal(finishPreviewWatch(), true);
	assert.equal(finishPreviewWatch(), false);
});

test("input still wins when the preview has timed out before hydration", t => {
	const { window, sheet, release } = changedWidthReload(t);
	release();
	assert.equal(sheet.disabled, true);
	window.dispatchEvent(new Event("keydown"));
	assert.equal(finishPreviewWatch(), true);
});

test("an uninterrupted reload hands over to the shelf without releasing its styles early", t => {
	const { window, sheet } = changedWidthReload(t);
	assert.equal(finishPreviewWatch(), false);
	window.dispatchEvent(new Event("pointerdown"));
	assert.equal(sheet.disabled, false);
});
