export const formatNames = { cd: "CD", vinyl: "Vinyl", mixed: "Mixed set" };

// A stable URL per release, including when several physical copies share it.
export function recordPath(id: string) {
	return "/records/" + encodeURIComponent(id);
}
