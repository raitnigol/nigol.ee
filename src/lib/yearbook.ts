import { createHash } from "node:crypto";
import { physicalReleasesFor } from "../data/pohhu";
import { posts, postFor } from "../data/writing";
import { count, parseCountHistory, type CountPoint } from "./collectionHistory";
import { localPath, type Locale } from "./i18n";
import { SITE_URL } from "./site";
import type { PublishedRecord } from "./publishedRecord";
import { recordPath } from "./recordPath";

export type Edition = {
	year: number;
	status: "draft" | "published";
	from: string;
	through: string;
	intro: Record<Locale, string>;
	cover?: { id: string; day: string; commit: string };
	counts?: { asOf: number; points: readonly CountPoint[] };
	posts: readonly string[];
	milestones: readonly (Record<Locale, string> & {
		day: string;
		commit: string;
		href: string;
	})[];
	records: readonly {
		day: string;
		kind: "addition" | "discovery";
		key: string;
	}[];
	releases: readonly { day: string; slug: string }[];
	listening: readonly {
		day: string;
		tracks: readonly { artist: string; title: string; spotifyId: string }[];
	}[];
	highlights: readonly string[];
	closing?: Record<Locale, string>;
};

const calendar = new Intl.DateTimeFormat("sv-SE", {
	timeZone: "Europe/Tallinn",
	year: "numeric",
	month: "2-digit",
	day: "2-digit"
});

export const dayInTallinn = (instant: number | string) =>
	calendar.format(new Date(instant));

export function dateLabel(iso: string, locale: Locale, withYear = false) {
	return new Intl.DateTimeFormat(locale === "et" ? "et-EE" : "en-GB", {
		timeZone: "Europe/Tallinn",
		day: "numeric",
		month: "short",
		...(withYear && { year: "numeric" })
	}).format(new Date(iso + "T12:00:00Z"));
}

export function inEdition(edition: Edition, day: string) {
	return (
		day >= edition.from &&
		day <= edition.through &&
		day.startsWith(edition.year + "-") &&
		/^\d{4}-\d{2}-\d{2}$/.test(day) &&
		Number.isFinite(Date.parse(day)) &&
		new Date(day).toISOString().slice(0, 10) === day
	);
}

export function articlesFor(book: Edition, locale: Locale) {
	return book.posts.flatMap(path => {
		const post = posts.find(p => p.path === path);
		if (!post || !inEdition(book, dayInTallinn(post.published))) return [];
		return [postFor(post, locale)];
	});
}

export function releasesFor(book: Edition, locale: Locale) {
	const approved = physicalReleasesFor(locale);
	return book.releases.flatMap(({ day, slug }) => {
		const release = approved.find(r => r.slug === slug);
		if (
			!release ||
			release.releaseYear !== book.year ||
			!inEdition(book, day)
		)
			return [];
		return [{ day, release }];
	});
}

export function visibleEdition(edition: Edition, env: NodeJS.ProcessEnv) {
	if (edition.status === "published") return true;
	// Never expose a work in progress on the production deployment.
	if (env.VERCEL_ENV)
		return env.VERCEL_ENV === "preview" || env.VERCEL_ENV === "development";
	return env.NODE_ENV === "development" || env.YEARBOOK_PREVIEW === "1";
}

// A preview can use the migration snapshot and have no history feed.
// Check the dated totals against the public shelf without giving previews a token.
export function yearbookLink(edition: Edition, path: string, locale: Locale) {
	const href = localPath(path, locale);
	return edition.status === "draft" &&
		/^\/physical-media(?:[?#]|$)/.test(path)
		? SITE_URL + href
		: href;
}

export function archiveLinks(all: readonly Edition[], current: number) {
	return all
		.filter(item => item.status === "published" && item.year < current)
		.map(item => item.year)
		.sort((a, b) => b - a);
}

// A single observation is a count, not a series of purchases or a growth rate.
export function shelfSummary(edition: Edition) {
	const frozen = edition.counts;
	if (!frozen) return;
	const points = parseCountHistory(frozen.points);
	const first = points[0],
		last = points[points.length - 1];
	if (
		!Number.isSafeInteger(frozen.asOf) ||
		last.at > frozen.asOf ||
		!inEdition(edition, dayInTallinn(first.at)) ||
		!inEdition(edition, dayInTallinn(frozen.asOf))
	)
		throw Error("Shelf counts outside the saved interval");
	return {
		from: dayInTallinn(first.at),
		through: dayInTallinn(frozen.asOf),
		total: count(last, "all"),
		point: last,
		net: points.length > 1 ? count(last, "all") - count(first, "all") : null
	};
}

// No IDs, titles, covers, slugs or private notes are archived with a choice.
export function copyKey(copyId: string) {
	return createHash("sha256").update(copyId).digest("hex");
}

export async function visibleCopies(
	edition: Edition,
	readCurrent: () => Promise<
		readonly Pick<
			PublishedRecord,
			"id" | "copyId" | "title" | "artist" | "format"
		>[]
	>
) {
	const choices = edition.records.filter(item =>
		inEdition(edition, item.day)
	);
	if (!choices.length) return [];
	try {
		const current = new Map(
			(await readCurrent()).map(row => [copyKey(row.copyId), row])
		);
		return choices.flatMap(({ key, day, kind }) => {
			const record = current.get(key);
			if (!record) return [];
			return [
				{
					day,
					kind,
					title: record.title,
					artist: record.artist,
					href: recordPath(record),
					format: record.format
				}
			];
		});
	} catch {
		// If we can't prove the copy is still public, show only the saved totals.
		return [];
	}
}
