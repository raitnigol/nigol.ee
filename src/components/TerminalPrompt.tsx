"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { type Locale, localPath, translator } from "../lib/i18n";
import {
	actionsFor,
	completions,
	parseCommand,
	randomRecordHit,
	remember,
	sharedPrefix,
	shortcutsFor,
	type Command
} from "../lib/terminalCommands";
import { SessionPrompt, TerminalCommand } from "./TerminalWindow";
import { NekoFace } from "./NekoFace";
import { IntentLink } from "./IntentLink";

function pagesFor(locale: Locale) {
	const t = translator(locale);
	return [
		[t("Music", "Muusika"), "/music"],
		[t("Collection", "Plaadikogu"), "/physical-media"],
		[t("Record index", "Plaadiregister"), "/records"],
		[t("Digital art", "Digikunst"), "/digital-art"],
		[t("Blog", "Blogi"), "/blog"],
		[t("Network", "Üks käik lehele nigol.ee"), "/network"],
		[t("Colophon", "Veebilehest"), "/colophon"]
	] as const;
}

type Output =
	| "ls"
	| "neofetch"
	| "help"
	| "history"
	| "unknown"
	| "loading"
	| "empty"
	| "offline"
	| "meow-offline"
	| NonNullable<ReturnType<typeof randomRecordHit>>;

export function TerminalPrompt({
	locale,
	next,
	react
}: {
	locale: Locale;
	next: string;
	react: string;
}) {
	const t = translator(locale);
	const shortcuts = shortcutsFor(locale);
	const field = useRef<HTMLInputElement>(null);
	const pending = useRef<AbortController | null>(null);
	const [line, setLine] = useState("");
	const [history, setHistory] = useState<Command[]>([]);
	const [cursor, setCursor] = useState<number | null>(null);
	const [result, setResult] = useState<Output | null>(null);
	const value = cursor === null ? line : history[cursor];
	const matches = completions(value);

	useEffect(() => () => pending.current?.abort(), []);

	// New output appears above the prompt. Keep the next command in reach.
	useEffect(() => {
		if (result && result !== "loading")
			field.current?.scrollIntoView({
				block: "nearest",
				behavior: "instant"
			});
	}, [result]);

	async function pickRecord(neko = false) {
		const request = new AbortController();
		pending.current = request;
		setResult("loading");
		try {
			const res = await fetch(
				locale === "et" ? "/api/search?lang=et" : "/api/search",
				{
					cache: "no-store",
					signal: AbortSignal.any([
						request.signal,
						AbortSignal.timeout(10000)
					])
				}
			);
			if (!res.ok) throw Error();
			const hit = randomRecordHit(await res.json());
			if (request.signal.aborted) return;
			if (hit && neko) setResult(hit);
			else if (hit) {
				setResult(null);
				window.location.assign(localPath(hit.href, locale));
			} else setResult("empty");
		} catch {
			if (!request.signal.aborted)
				setResult(neko ? "meow-offline" : "offline");
		}
	}

	function edit(text: string) {
		pending.current?.abort();
		if (result === "loading") setResult(null);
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
			case "meow":
			case "shelf --random":
				void pickRecord(command === "meow");
				break;
			default: {
				const link = shortcuts.find(([name]) => name === command);
				if (link) {
					setResult(null);
					field.current?.blur();
					window.location.assign(localPath(link[1], locale));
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
			if (result === "loading") setResult(null);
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
			<div role="status" aria-atomic="true" className="terminal-output">
				{result === "unknown" &&
					t(
						"Unknown command. Try help.",
						"Tundmatu käsk. Proovi käsku help."
					)}
				{result && result !== "unknown" && (
					<TerminalCommand
						key={history.at(-1)}
						command={history.at(-1)}
					>
						{result === "loading" &&
							t("Picking a record…", "Valin plaati…")}
						{result === "empty" &&
							t("The shelf is empty.", "Riiul on tühi.")}
						{typeof result === "object" && (
							<div className="terminal-pick">
								<NekoFace />
								<div>
									<span>
										{t("Neko’s pick", "Neko valik")}
									</span>{" "}
									<IntentLink href={result.href}>
										{result.name ||
											t("Open record", "Ava plaat")}
									</IntentLink>
									{result.detail && <p>{result.detail}</p>}
								</div>
							</div>
						)}
						{(result === "offline" ||
							result === "meow-offline") && (
							<>
								{t(
									"The shelf is unavailable.",
									"Riiulit ei saa praegu avada."
								)}{" "}
								<button
									type="button"
									onClick={() =>
										run(
											result === "meow-offline"
												? "meow"
												: "shelf --random"
										)
									}
								>
									{t("Try again", "Proovi uuesti")}
								</button>
							</>
						)}
						{result === "neofetch" && (
							<dl className="terminal-stack">
								<div>
									<dt>{t("Site", "Sait")}</dt>
									<dd>nigol.ee</dd>
								</div>
								<div>
									<dt>{t("Stack", "Tarkvara")}</dt>
									<dd>
										Next.js {next} / React {react} /
										TypeScript
									</dd>
								</div>
								<div>
									<dt>{t("Build", "Versioon")}</dt>
									<dd>
										{commit
											? "Vercel / " + commit.slice(0, 7)
											: t(
													"Local build",
													"Kohalik versioon"
											  )}{" "}
										·{" "}
										<IntentLink href="/colophon">
											{t("Colophon", "Veebilehest")}
										</IntentLink>
									</dd>
								</div>
							</dl>
						)}
						{result === "ls" && (
							<div className="terminal-options">
								{pagesFor(locale).map(([name, href]) => (
									<IntentLink key={href} href={href}>
										{name}
									</IntentLink>
								))}
							</div>
						)}
						{result === "history" && (
							<ol
								aria-label={t(
									"Recent commands",
									"Viimased käsud"
								)}
							>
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
								{[...actionsFor(locale), ...shortcuts].map(
									entry => (
										<div key={entry[0]}>
											<button
												type="button"
												aria-label={
													t("Run ", "Käivita ") +
													entry[0]
												}
												onClick={() => {
													field.current?.focus();
													run(entry[0]);
												}}
											>
												{entry[0]}
											</button>
											<span>{entry.at(-1)}</span>
										</div>
									)
								)}
							</div>
						)}
					</TerminalCommand>
				)}
			</div>
			<form
				onSubmit={event => {
					event.preventDefault();
					run(value.trim() ? parseCommand(value) : "help");
				}}
				autoComplete="off"
			>
				<label htmlFor="terminal-command">
					<SessionPrompt />
					<span className="sr-only">
						{t("Terminal command", "Terminali käsk")}
					</span>
				</label>
				<span className="terminal-entry">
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
					/>
					{!value && (
						<span className="home-terminal__cursor" aria-hidden />
					)}
				</span>
				<button
					type="submit"
					aria-label={t("Run command", "Käivita käsk")}
					title={t("Run command", "Käivita käsk")}
				>
					<span aria-hidden="true">↵</span>
				</button>
			</form>
			<div role="status" aria-atomic="true">
				{matches.length > 0 && (
					<div className="terminal-options">
						<span>{t("Complete", "Täienda käsku")}</span>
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
				)}
			</div>
			<div className="terminal-hints">
				<span id="terminal-hint">
					{t(
						"Site shortcuts only. Tab to complete. ↑ ↓ for history.",
						"Ainult saidi otseteed. Tab lõpetab käsu, ↑ ↓ näitavad ajalugu."
					)}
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
		</div>
	);
}
