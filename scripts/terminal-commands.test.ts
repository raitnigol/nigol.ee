import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HomeTerminals } from "../src/components/HomeTerminals";
import {
	actions,
	completions,
	parseCommand,
	randomRelease,
	remember,
	sharedPrefix,
	shortcuts,
	type Command
} from "../src/lib/terminalCommands";

test("the prompt only accepts complete shortcuts, with predictable case and spacing", () => {
	for (const [command] of [...actions, ...shortcuts]) {
		assert.equal(parseCommand(command), command);
		assert.deepEqual(completions(command), []);
	}
	assert.equal(parseCommand(" CAT   WORK.txt "), "cat work.txt");
	for (const input of [
		"who",
		"https://example.com",
		"history extra",
		"cat private.txt",
		"ls; help",
		"shelf --random | help",
		"__proto__",
		"constructor",
		""
	]) {
		assert.equal(parseCommand(input), undefined);
	}
	assert.deepEqual(completions("shelf --"), [
		"shelf --signed",
		"shelf --random"
	]);
	assert.deepEqual(completions("CAT W"), ["cat work.txt"]);
	assert.deepEqual(completions(""), []);
	assert.equal(sharedPrefix(completions("shel")), "shelf --");
	assert.equal(sharedPrefix(completions("shelf --r")), "shelf --random");
	assert.equal(sharedPrefix(completions("cat ")), "cat ");
	assert.equal(sharedPrefix(completions("help")), "");
});

test("shelf and player shortcuts work in the prompt, including the old player command", () => {
	assert.deepEqual(completions("ls s"), ["ls shelf/"]);
	assert.deepEqual(completions("playerctl"), ["playerctl metadata"]);
	assert.equal(parseCommand("spotifyctl status"), "playerctl metadata");
	assert.equal(parseCommand("ls shelf/.."), undefined);
	assert.equal(parseCommand("playerctl play"), undefined);
});

test("command history is bounded and ignores immediate repeats", () => {
	let history: Command[] = [];
	for (let i = 0; i < 25; i++)
		history = remember(history, i % 2 ? "help" : "ls");
	assert.equal(history.length, 20);
	assert.equal(history.at(-1), "ls");
	assert.deepEqual(remember(history, "ls"), history);
});

test("random record ignores pages, artist paths and unrelated or malformed URLs", () => {
	const skipped = [
		null,
		{},
		{ kind: "Page", href: "/records/a" },
		...[
			"/records/artists",
			"/records/artists/nigol",
			"https://example.com/",
			"//example.com",
			"/records/../music",
			"/records/%2f..",
			"/records/a?q=x"
		].map(href => ({ kind: "Record", href }))
	];
	assert.equal(randomRelease(skipped), null);
	assert.equal(randomRelease([]), null);
	assert.throws(() => randomRelease({ error: "unavailable" }));
	const records = [
		...skipped,
		{ kind: "Record", href: "/records/first" },
		{ kind: "Record", href: "/records/last~1q" }
	];
	assert.equal(
		randomRelease(records, () => 0),
		"/records/first"
	);
	assert.equal(
		randomRelease(records, () => 0.9999),
		"/records/last~1q"
	);
});

test("navigation works with the initial markup and the prompt has no submit field name", () => {
	const html = renderToStaticMarkup(createElement(HomeTerminals));
	for (const [, href] of shortcuts)
		assert.ok(html.includes('href="' + href + '"'), href);
	assert.match(html, /id="terminal-command"/);
	assert.doesNotMatch(html, /<input[^>]*\bname=/);
});

test("the cat command is exact, local and hidden until typed", () => {
	assert.equal(parseCommand(" MEOW "), "meow");
	assert.deepEqual(completions("me"), []);
	assert.equal(parseCommand("meow --random"), undefined);
	assert.doesNotMatch(
		renderToStaticMarkup(createElement(HomeTerminals)),
		/meow/
	);
});
