// The snapshot and the public shelf endpoint use the same release and
// physical-copy IDs. Report row numbers, never upstream contents or copy IDs.
export function catalogue(rows) {
	const issues = [];
	const report = (type, reason, where) =>
		issues.push({ type, reason, where });
	const copies = new Map(),
		releases = new Map(),
		editions = new Map();
	if (!Array.isArray(rows) || !rows.length) {
		report("error", "Catalogue missing or empty", "catalogue");
		return issues;
	}
	const valid = value => typeof value === "string" && value.trim().length > 0;
	for (const [index, row] of rows.entries()) {
		const here = "row " + (index + 1);
		if (!row || typeof row !== "object" || Array.isArray(row)) {
			report("error", "Invalid row", here);
			continue;
		}
		for (const key of ["id", "copyId", "title", "artist"]) {
			if (!valid(row[key])) report("error", "Missing " + key, here);
		}
		if (!["cd", "vinyl", "mixed"].includes(row.format))
			report("error", "Invalid format", here);
		if (row.year != null && !/^\d{4}$/.test(row.year))
			report("review", "Check year", here);
		if (
			typeof row.editionDate === "string" &&
			row.year &&
			Number(row.editionDate.slice(0, 4)) < Number(row.year)
		)
			report("review", "Pressing predates album year", here);
		if (!row.editionConfirmed && (row.catalogNumber || row.editionDate))
			report("review", "Edition fields on an unconfirmed pressing", here);
		if (
			row.image !== undefined &&
			(!valid(row.image) || row.image.endsWith("/placeholder.jpg"))
		)
			report("error", "Missing cover", here);
		for (const field of ["tracks", "mediaCount"]) {
			if (
				row[field] != null &&
				(!Number.isInteger(row[field]) || row[field] < 1)
			)
				report("error", "Invalid " + field, here);
		}
		for (const [key, seen] of [
			["id", releases],
			["copyId", copies]
		]) {
			const value = valid(row[key]) ? row[key].trim() : "";
			if (!value) continue;
			if (seen.has(value)) {
				const prev = seen.get(value);
				const differences = [
					"artist",
					"title",
					"format",
					"year",
					"catalogNumber"
				].filter(f => rows[prev][f] !== row[f]);
				report(
					"error",
					"Repeated " +
						key +
						(differences.length
							? " with conflicting " + differences.join(", ")
							: ""),
					"rows " + (prev + 1) + " and " + (index + 1)
				);
			} else seen.set(value, index);
		}
		// Two copies with different identifiers and matching edition information
		// are worth showing in the report, never a reason to delete either.
		const key = JSON.stringify([
			row.artist,
			row.title,
			row.format,
			row.catalogNumber || null
		]);
		if (editions.has(key)) {
			const prev = editions.get(key);
			if (
				[row.id, row.copyId, rows[prev].id, rows[prev].copyId].every(
					valid
				) &&
				row.id.trim() !== rows[prev].id.trim() &&
				row.copyId.trim() !== rows[prev].copyId.trim()
			)
				report(
					"info",
					"Matching title and format, distinct copies",
					"rows " + (prev + 1) + " and " + (index + 1)
				);
		} else editions.set(key, index);
	}
	return issues;
}

export const publicOrigin = "https://www.nigol.ee";
// Only review HTTPS destinations the site actually links to. Don't follow
// arbitrary hosts found in live HTML, including in redirects.
const providers = new Set([
	"www.nigol.ee",
	"nigol.ee",
	"www.internet.ee",
	"internet.ee",
	"www.linkedin.com",
	"github.com",
	"open.spotify.com",
	"www.youtube.com",
	"youtube.com",
	"steamcommunity.com",
	"www.reddit.com",
	"reddit.com",
	"facebook.com",
	"www.vinted.ee",
	"voco.ee",
	"www.ungeneva.org",
	"ukraine.ohchr.org",
	"www.mozilla.org",
	"share.google",
	"www.google.com",
	"www.instagram.com",
	"forms.gle",
	"docs.google.com",
	"www.facebook.com",
	"www.cloudflare.com",
	"developer.mozilla.org",
	"www.rfc-editor.org",
	"vercel.com",
	"www.iana.org",
	"i.scdn.co",
	"i.discogs.com",
	"www.discogs.com",
	"discogs.com",
	"musicbrainz.org",
	"www.musicbrainz.org",
	"coverartarchive.org",
	"archive.org",
	// Primary documentation and original-document mirrors cited in the CD guide.
	"amiaopensource.github.io",
	"cue.tools",
	"cdrdao.sourceforge.net",
	"datatracker.ietf.org",
	"ecma-international.org",
	"ffmpeg.org",
	"forum.dbpoweramp.com",
	"helpguide.sony.net",
	"iasa-web.org",
	"isrc.ifpi.org",
	"libcdio.github.io",
	"qpxtool.sourceforge.io",
	"support.discogs.com",
	"support.gs1.org",
	"www.accuraterip.com",
	"www.archives.gov",
	"www.clir.org",
	"www.discmakers.com",
	"www.exactaudiocopy.de",
	"www.ffmpeg.org",
	"www.iasa-web.org",
	"www.illustrated-db-discography.nl",
	"www.keyproduction.co.uk",
	"www.memory-tech.co.jp",
	"www.sony.com",
	"www.sonydadc.com",
	"www.sonymusic.co.jp",
	"www.universal-music.co.jp",
	"www.worldradiohistory.com",
	"www.xiph.org"
]);
export function allowed(url, start = url) {
	// The Cover Art Archive distributes MusicBrainz artwork via rotating
	// Internet Archive mirrors. Limit those redirects to the original release.
	const release =
		start.hostname === "coverartarchive.org" &&
		start.pathname.match(/^\/release\/([0-9a-f-]{36})\//i)?.[1];
	const mirror =
		release &&
		/^(?:ia|dn)\d+\.[a-z]+\.archive\.org$/.test(url.hostname) &&
		url.pathname.includes("/mbid-" + release + "/");
	return (
		url.protocol === "https:" &&
		!url.username &&
		!url.password &&
		!url.port &&
		(providers.has(url.hostname) || Boolean(mirror))
	);
}

// Retry unavailable resources once. Only two conclusive missing responses
// mean a broken link. A timeout followed by a 404 needs another look.
export function verdict(first, second) {
	if (second === "ok" || (!second && first === "ok")) return "ok";
	if (["missing", "invalid"].includes(first) && second === first)
		return "error";
	return "review";
}

export function linkState(code) {
	if (code === 404 || code === 410) return "missing";
	if ([401, 403, 429, 451, 999].includes(code)) return "restricted";
	if (code >= 200 && code < 300) return "ok";
	return "unavailable";
}

// Local policy for interpreting aggregates. Keep small samples visible as
// counts only. There is no route-level result when a metric was not captured.
export function fieldResult(name, count, p75) {
	const targets = { lcpMs: 2500, inpMs: 200, cls: 0.1 };
	if (
		!Object.hasOwn(targets, name) ||
		!Number.isSafeInteger(count) ||
		count < 0
	)
		throw new Error("Invalid aggregate");
	if (count < 100) return { count, status: "insufficient" };
	if (!Number.isFinite(p75) || p75 < 0) throw new Error("Invalid percentile");
	return { count, p75, status: p75 > targets[name] ? "review" : "ok" };
}
