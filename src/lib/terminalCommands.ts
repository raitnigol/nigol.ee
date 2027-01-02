import { type Locale, translator } from "./i18n";

export const shelfCommand = "ls shelf/";
export const spotifyCommand = "playerctl metadata";

// Fixed local destinations only. Never pass the input to a URL, shell or API.
export function shortcutsFor(locale: Locale) {
	const t = translator(locale);
	return [
		["whoami", "#profile", t("Profile", "Minu profiil")],
		["ls links/", "#links", t("Social profiles", "Minu profiilid")],
		[
			"cat projects.txt",
			"#projects",
			t("Featured project", "Esiletõstetud projekt")
		],
		["cat work.txt", "#work", t("Work and awards", "Töö ja tunnustus")],
		["cat about.txt", "#about", t("Beyond work", "Väljaspool tööd")],
		["cat music.txt", "#music", t("Music and art", "Muusika ja kunst")],
		[
			shelfCommand,
			"/physical-media#collection",
			t("Browse the collection", "Vaata plaadikogu")
		],
		[
			spotifyCommand,
			"#spotify",
			t("Spotify activity", "Spotify kuulamine")
		],
		["cowsay", "#cowsay", t("Copypastas", "Juhuslik tsitaat")],
		[
			"shelf --signed",
			t(
				"/physical-media?q=signed#collection",
				"/physical-media?q=autogrammiga#collection"
			),
			t("Signed copies", "Autogrammiga plaadid")
		],
		[
			"network",
			"/network",
			t("Follow a visit to nigol.ee", "Üks käik lehele nigol.ee")
		]
	] as const;
}
export function actionsFor(locale: Locale) {
	const t = translator(locale);
	return [
		["ls", t("List site pages", "Näita saidi lehti")],
		["shelf --random", t("Open a random record", "Ava juhuslik plaat")],
		[
			"neofetch",
			t("Show the website stack", "Näita veebilehe tehnoloogiaid")
		],
		["history", t("List recent commands", "Näita viimaseid käske")],
		["clear", t("Clear the output", "Tühjenda väljund")],
		["help", t("Explain the shortcuts", "Näita käskude kirjeldusi")]
	] as const;
}
export const shortcuts = shortcutsFor("en");
export const actions = actionsFor("en");

const commands = [
	...shortcuts.map(([name]) => name),
	...actions.map(([name]) => name)
];
export type Command = (typeof commands)[number] | "meow";

function normalize(input: string) {
	return input.trim().toLowerCase().replace(/\s+/g, " ");
}

export function parseCommand(input: string) {
	const text = normalize(input);
	// This one stays out of help and autocomplete.
	if (text === "meow") return text;
	// Keep the previous Spotify shortcut working for returning visitors.
	if (text === "spotifyctl status") return spotifyCommand;
	return commands.find(name => name === text);
}

export function completions(input: string) {
	const text = normalize(input);
	if (!text || commands.some(name => name === text)) return [];
	return commands.filter(name => name.startsWith(text));
}

// Grow only to the common prefix. A further Tab must be able to leave the field.
export function sharedPrefix(matches: Command[]): string {
	let prefix: string = matches[0] ?? "";
	while (prefix && !matches.every(name => name.startsWith(prefix)))
		prefix = prefix.slice(0, -1);
	return prefix;
}

export function remember(history: Command[], name: Command) {
	return history.at(-1) === name ? history : [...history.slice(-19), name];
}

// The public search index already contains one path per published release.
// Reject other hit kinds, external URLs, nested routes and encoded separators.
export function randomRecordHit(items: unknown, random = Math.random) {
	if (!Array.isArray(items)) throw Error("No search index");
	const records = items.filter(
		item =>
			item?.kind === "Record" &&
			typeof item.href === "string" &&
			/^\/records\/[a-zA-Z0-9_~-]+$/.test(item.href) &&
			item.href !== "/records/artists"
	);
	if (!records.length) return null;
	const record = records[Math.floor(random() * records.length)];
	return {
		href: record.href as string,
		name: typeof record.name === "string" ? record.name : "",
		detail: typeof record.detail === "string" ? record.detail : ""
	};
}
export function randomRelease(items: unknown, random = Math.random) {
	return randomRecordHit(items, random)?.href ?? null;
}
