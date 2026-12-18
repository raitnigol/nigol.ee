function formatters(region: string) {
	const timeZone = "Europe/Tallinn";
	return {
		date: new Intl.DateTimeFormat(region, {
			dateStyle: "medium",
			timeZone
		}),
		month: new Intl.DateTimeFormat(region, {
			month: "short",
			year: "numeric",
			timeZone
		}),
		stamp: new Intl.DateTimeFormat(region, {
			dateStyle: "medium",
			timeStyle: "short",
			timeZone
		}),
		decimal: new Intl.NumberFormat(region, {
			minimumFractionDigits: 1,
			maximumFractionDigits: 1
		})
	};
}
export const historyFormats = {
	en: formatters("en-GB"),
	et: formatters("et-EE")
};
