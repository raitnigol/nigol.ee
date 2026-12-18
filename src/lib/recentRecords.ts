// The presence of a valid list is the visitor's opt-in. An empty list
// remembers that choice. Removing the key switches recording off.
const key = "nigol:recent-copies:v1";
const changed = "nigol:recents";
const limit = 6;
let temporary: string | undefined;

export function parseRecent(raw: string | null) {
	if (!raw || raw.length > 1024) return null;
	try {
		const ids: unknown = JSON.parse(raw);
		if (
			Array.isArray(ids) &&
			ids.length <= limit &&
			ids.every(id => typeof id === "string" && /^[\w-]{1,128}$/.test(id))
		)
			return [...new Set<string>(ids)];
	} catch {
		/* Treat malformed data as disabled. */
	}
	return null;
}

export function recentSnapshot() {
	if (temporary !== undefined) return "!" + temporary;
	try {
		return window.localStorage.getItem(key);
	} catch {
		return "!";
	}
}

export function recentState(snapshot: string | null) {
	const transient = !!snapshot?.startsWith("!");
	return {
		transient,
		ids: parseRecent(transient ? snapshot?.slice(1) ?? null : snapshot)
	};
}

export function subscribeRecent(notify: () => void) {
	function storage(e: StorageEvent) {
		if (e.key !== null && e.key !== key) return;
		temporary = undefined;
		notify();
	}
	window.addEventListener(changed, notify);
	window.addEventListener("storage", storage);
	window.addEventListener("pageshow", notify);
	return () => {
		window.removeEventListener(changed, notify);
		window.removeEventListener("storage", storage);
		window.removeEventListener("pageshow", notify);
	};
}

export function setRecent(ids: string[] | null) {
	const raw = ids ? JSON.stringify(ids) : "";
	try {
		if (ids) window.localStorage.setItem(key, raw);
		else window.localStorage.removeItem(key);
		temporary = undefined;
	} catch {
		// If a quota was reached, avoid leaving a stale list for next time.
		try {
			window.localStorage.removeItem(key);
		} catch {
			/* storage blocked */
		}
		temporary = raw;
	}
	window.dispatchEvent(new Event(changed));
}

export function rememberRecord(copyId: string) {
	const { ids } = recentState(recentSnapshot());
	if (!ids || ids[0] === copyId) return;
	setRecent([copyId, ...ids.filter(id => id !== copyId)].slice(0, limit));
}

export function publicRecents<T extends { copyId: string }>(
	records: T[],
	ids: string[]
) {
	const published = new Map(records.map(record => [record.copyId, record]));
	return ids.flatMap(id => published.get(id) ?? []);
}
