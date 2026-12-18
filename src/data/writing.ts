export const poem = {
	stanzas: [
		[
			"Tell your mother you love her",
			"while her voice is still close enough to answer."
		],
		[
			"She gave you more than she had,",
			"carried you through days you were too young to understand,",
			"and looked at you",
			"with the quiet grace of someone",
			"who had already suffered,",
			"yet still chose love."
		],
		[
			"Because one day, without warning,",
			"you may search for those eyes",
			"and find only the memory of them looking back."
		],
		[
			"And when she is no longer here to hold you,",
			"may you feel her still —",
			"somewhere beyond the clouds,",
			"watching over the life",
			"she gave everything to protect."
		]
	]
};

export const firstPost = {
	path: "/blog/building-nigol-ee",
	image: "/blog.png",
	title: "Building nigol.ee, one record at a time",
	author: "Rait Nigol",
	published: "2026-12-16T17:22:29Z",
	updated: "2026-12-16T17:41:44Z",
	summary:
		"Why one Lana Del Rey album gets one cover on my homepage and three entries on my shelf."
};

export const networkPost = {
	path: "/blog/what-happens-when-you-type-nigol-ee",
	image: "/network.png",
	title: "What happens when you type nigol.ee into a browser?",
	author: "Rait Nigol",
	published: "2026-12-18T08:18:00Z",
	summary:
		"Why the first response has no homepage, the second has my name and a later one has my records."
};

export const posts = [networkPost, firstPost];

const blogDate = new Intl.DateTimeFormat("en-GB", {
	timeZone: "Europe/Tallinn",
	day: "numeric",
	month: "short",
	year: "numeric"
});
const blogTime = new Intl.DateTimeFormat("en-GB", {
	timeZone: "Europe/Tallinn",
	hour: "2-digit",
	minute: "2-digit",
	timeZoneName: "short"
});
export function postDate(iso: string) {
	return blogDate.format(new Date(iso));
}
export function postTime(iso: string) {
	return blogTime.format(new Date(iso));
}
