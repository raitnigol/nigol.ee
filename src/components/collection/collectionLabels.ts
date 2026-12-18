import type { Locale } from "../../lib/i18n";
import type { Series } from "../../lib/collectionHistory";

const units = {
	en: {
		all: ["record", "records"],
		cd: ["CD", "CDs"],
		vinyl: ["vinyl record", "vinyl records"],
		mixed: ["mixed set", "mixed sets"]
	},
	et: {
		all: ["plaat", "plaati"],
		cd: ["CD", "CD-d"],
		vinyl: ["vinüülplaat", "vinüülplaati"],
		mixed: ["komplekt", "komplekti"]
	}
} satisfies Record<Locale, Record<Series, [string, string]>>;

export function unit(format: Series, count: number, locale: Locale) {
	return units[locale][format][count === 1 ? 0 : 1];
}

export const formatLabels = {
	en: { all: "All", cd: "CDs", vinyl: "Vinyl", mixed: "Mixed sets" },
	et: { all: "Kõik", cd: "CD-d", vinyl: "Vinüülid", mixed: "Komplektid" }
} satisfies Record<Locale, Record<Series, string>>;
