"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
	actions,
	completions,
	parseCommand,
	randomRelease,
	remember,
	sharedPrefix,
	shortcuts,
	type Command
} from "../lib/terminalCommands";
import { IntentLink } from "./IntentLink";

const pages = [
	["Music", "/music"],
	["Collection", "/physical-media"],
	["Record index", "/records"],
	["Digital art", "/digital-art"],
	["Blog", "/blog"],
	["Network", "/network"],
	["Colophon", "/colophon"]
];

type Output =
	| "ls"
	| "neofetch"
	| "help"
	| "history"
	| "unknown"
	| "loading"
	| "empty"
	| "offline";

export function TerminalPrompt({
	next,
	react
}: {
	next: string;
	react: string;
}) {
	const field = useRef<HTMLInputElement>(null);
	const pending = useRef<AbortController | null>(null);
	const [line, setLine] = useState("");
	const [history, setHistory] = useState<Command[]>([]);
	const [cursor, setCursor] = useState<number | null>(null);
	const [result, setResult] = useState<Output | null>(null);
	const value = cursor === null ? line : history[cursor];
	const matches = completions(value);

	useEffect(() => () => pending.current?.abort(), []);

	async function pickRecord() {
		const request = new AbortController();
		pending.current = request;
		setResult("loading");
		try {
			const res = await fetch("/api/search", {
				cache: "no-store",
				signal: AbortSignal.any([
					request.signal,
					AbortSignal.timeout(10000)
				])
			});
			if (!res.ok) throw Error();
			const href = randomRelease(await res.json());
			if (request.signal.aborted) return;
			if (href) {
				setResult(null);
				window.location.assign(href);
			} else setResult("empty");
		} catch {
			if (!request.signal.aborted) setResult("offline");
		}
	}

	function edit(text: string) {
		pending.current?.abort();
		setResult(null);
		setCursor(null);
		setLine(text);
	}

	function run(command: Command | undefined) {
		edit("");
		if (!command) {
			setResult("unknown");
			return;
		}
		setHistory(remember(history, command));
		switch (command) {
			case "clear":
				setResult(null);
				break;
			case "help":
			case "ls":
			case "history":
			case "neofetch":
				setResult(command);
				break;
			case "shelf --random":
				void pickRecord();
				break;
			default: {
				const link = shortcuts.find(([name]) => name === command);
				if (link) {
					setResult(null);
					field.current?.blur();
					window.location.assign(link[1]);
				}
			}
		}
	}

	function keyDown(event: KeyboardEvent<HTMLInputElement>) {
		if (
			event.nativeEvent.isComposing ||
			event.shiftKey ||
			event.ctrlKey ||
			event.metaKey ||
			event.altKey
		)
			return;
		if (event.key === "ArrowUp" && history.length) {
			event.preventDefault();
			pending.current?.abort();
			setResult(null);
			setCursor(Math.max(0, (cursor ?? history.length) - 1));
		} else if (event.key === "ArrowDown" && cursor !== null) {
			event.preventDefault();
			setCursor(cursor + 1 < history.length ? cursor + 1 : null);
		} else if (event.key === "Tab" && matches.length) {
			const prefix = sharedPrefix(matches);
			if (prefix && prefix !== value) {
				event.preventDefault();
				edit(prefix);
			}
		} else if (event.key === "Escape") edit("");
	}
	const commit = process.env.NEXT_PUBLIC_COMMIT_SHA;
	return (
		<div className="terminal-prompt">
			<form
				onSubmit={event => {
					event.preventDefault();
					run(value.trim() ? parseCommand(value) : "help");
				}}
				autoComplete="off"
			>
				<label htmlFor="terminal-command">
					<span aria-hidden="true">
						<span>guest@nigol.ee:</span>~$
					</span>
					<span className="sr-only">Terminal command</span>
				</label>
				<input
					id="terminal-command"
					ref={field}
					value={value}
					onChange={event => edit(event.target.value)}
					onKeyDown={keyDown}
					autoCapitalize="none"
					autoCorrect="off"
					enterKeyHint="go"
					spellCheck={false}
					aria-describedby="terminal-hint"
					maxLength={64}
					placeholder="Type help"
				/>
				<button type="submit">
					Run <span aria-hidden="true">↵</span>
				</button>
			</form>
			<div className="terminal-hints">
				<span id="terminal-hint">
					Site shortcuts only. Tab to complete. ↑ ↓ for history.
				</span>
				<div>
					{["help", "history", "clear"].map(name => (
						<button
							type="button"
							key={name}
							onClick={() => run(parseCommand(name))}
						>
							{name}
						</button>
					))}
				</div>
			</div>
			<div role="status" aria-atomic="true" className="terminal-output">
				{matches.length > 0 ? (
					<div className="terminal-options">
						<span>Complete</span>
						{matches.map(name => (
							<button
								type="button"
								key={name}
								onClick={() => {
									edit(name);
									field.current?.focus();
								}}
							>
								{name}
							</button>
						))}
					</div>
				) : (
					<>
						{result === "loading" && "Picking a record…"}
						{result === "empty" && "The shelf is empty."}
						{result === "offline" && (
							<>
								The shelf is unavailable.{" "}
								<button
									type="button"
									onClick={() => run("shelf --random")}
								>
									Try again
								</button>
							</>
						)}
						{result === "unknown" && "Unknown command. Try help."}
						{result === "neofetch" && (
							<dl className="terminal-stack">
								<div>
									<dt>Site</dt>
									<dd>nigol.ee</dd>
								</div>
								<div>
									<dt>Stack</dt>
									<dd>
										Next.js {next} / React {react} /
										TypeScript
									</dd>
								</div>
								<div>
									<dt>Build</dt>
									<dd>
										{commit
											? "Vercel / " + commit.slice(0, 7)
											: "Local build"}{" "}
										·{" "}
										<IntentLink href="/colophon">
											Colophon
										</IntentLink>
									</dd>
								</div>
							</dl>
						)}
						{result === "ls" && (
							<div className="terminal-options">
								{pages.map(([name, href]) => (
									<IntentLink key={href} href={href}>
										{name}
									</IntentLink>
								))}
							</div>
						)}
						{result === "history" && (
							<ol aria-label="Recent commands">
								{history.map((name, i) => (
									<li key={i}>
										<button
											type="button"
											onClick={() => {
												edit(name);
												field.current?.focus();
											}}
										>
											{name}
										</button>
									</li>
								))}
							</ol>
						)}
						{result === "help" && (
							<div className="terminal-help">
								{[...actions, ...shortcuts].map(entry => (
									<div key={entry[0]}>
										<button
											type="button"
											aria-label={"Run " + entry[0]}
											onClick={() => {
												field.current?.focus();
												run(entry[0]);
											}}
										>
											{entry[0]}
										</button>
										<span>{entry.at(-1)}</span>
									</div>
								))}
							</div>
						)}
					</>
				)}
			</div>
		</div>
	);
}
