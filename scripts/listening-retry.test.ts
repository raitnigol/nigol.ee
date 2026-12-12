import assert from "node:assert/strict";
import { test } from "node:test";
import { focusRecoveredContent } from "../src/components/ListeningRetry";

test("retry restores visible chart focus without scrolling or overriding a new focus", t => {
	const body = {};
	const document = { body, activeElement: body };
	const window = { innerHeight: 844, innerWidth: 390 };
	for (const [key, value] of Object.entries({ document, window })) {
		const previous = Object.getOwnPropertyDescriptor(globalThis, key);
		Object.defineProperty(globalThis, key, { configurable: true, value });
		t.after(() => {
			if (previous) Object.defineProperty(globalThis, key, previous);
			else Reflect.deleteProperty(globalThis, key);
		});
	}

	const calls: [number, FocusOptions][] = [];
	function card(top: number, left: number) {
		return {
			getBoundingClientRect: () => ({
				top,
				left,
				height: 110,
				width: 110
			}),
			focus: (options: FocusOptions) => calls.push([top, options])
		};
	}
	const chart = {
		isConnected: true,
		matches: () => false,
		querySelectorAll: () => [
			card(-410, 20),
			card(80, 490),
			card(120, 20),
			card(250, 20)
		]
	} as unknown as HTMLElement;
	focusRecoveredContent(chart);
	assert.deepEqual(calls, [[120, { preventScroll: true }]]);
	document.activeElement = {};
	focusRecoveredContent(chart);
	assert.equal(calls.length, 1);
});
