const month = new Intl.DateTimeFormat("en", {
	timeZone: "Europe/Tallinn",
	month: "numeric"
});
export function tallinnWinter(date = new Date()) {
	const m = Number(month.format(date));
	return m === 12 || m <= 2;
}
