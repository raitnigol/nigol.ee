import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import {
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

	const globals = {
		window,
		location,
		document: {
			fonts: { status: "loaded" },
			documentElement: { scrollHeight: 6000 },
			getElementById: () => ({
				getBoundingClientRect: () => ({ top: 3084 - window.scrollY })
			})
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
	return { window, location, navigation, stop };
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
