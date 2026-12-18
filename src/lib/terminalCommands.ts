// Fixed local destinations only. Never pass the input to a URL, shell or API.
export const shortcuts = [
	["whoami", "#profile", "Profile"],
	["ls links/", "#links", "Social profiles"],
	["cat projects.txt", "#projects", "Featured project"],
	["cat work.txt", "#work", "Work and awards"],
	["cat about.txt", "#about", "Beyond work"],
	["cat music.txt", "#music", "Music and art"],
	["spotifyctl status", "#spotify", "Spotify activity"],
	["cowsay", "#cowsay", "Copypastas"],
	["shelf --signed", "/physical-media?q=signed#collection", "Signed copies"],
	["network", "/network", "Follow a visit to nigol.ee"]
] as const;

export const actions = [
	["ls", "List site pages"],
	["shelf --random", "Open a random record"],
	["neofetch", "Show the website stack"],
	["history", "List recent commands"],
	["clear", "Clear the output"],
	["help", "Explain the shortcuts"]
] as const;

const commands = [
	...shortcuts.map(([name]) => name),
	...actions.map(([name]) => name)
];
export type Command = (typeof commands)[number];

function normalize(input: string) {
	return input.trim().toLowerCase().replace(/\s+/g, " ");
}

export function parseCommand(input: string) {
	const text = normalize(input);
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
export function randomRelease(items: unknown, random = Math.random) {
	if (!Array.isArray(items)) throw Error("No search index");
	const records = items.filter(
		item =>
			item?.kind === "Record" &&
			typeof item.href === "string" &&
			/^\/records\/[a-zA-Z0-9_~-]+$/.test(item.href) &&
			item.href !== "/records/artists"
	);
	if (!records.length) return null;
	return records[Math.floor(random() * records.length)].href as string;
}
