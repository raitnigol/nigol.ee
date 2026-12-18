import { translator, type Locale } from "./i18n";

// The order here is editorial. Never fill gaps from an older catalogue or
// persist titles, cover URLs or copy identifiers alongside a selection.
function selections(locale: Locale) {
	const t = translator(locale);
	return [
		{
			slug: "estonian-rap",
			name: t("Estonian rap", "Eesti räpp"),
			description: t(
				"Estonian hip-hop on my shelves, in album release order.",
				"Eesti hiphop minu riiulitel albumite ilmumise järjekorras."
			),
			ids: [
				"cd-ookulm-valk-selgest-taevast",
				"c62ad050-1147-46f9-85e2-db11fc31ffe3",
				"de5e6b07-83e9-4846-9e23-a7a65114165f",
				"cd-bad-art-pealik",
				"cd-benakanister-12-liitrit",
				"cd-paks-matu-ja-roki-15-aastat-liiga-hilja"
			]
		},
		{
			slug: "mobb-deep",
			name: t("Mobb Deep on CD", "Mobb Deep CD-del"),
			description: t(
				"The Queensbridge duo’s albums in my CD collection, earliest first.",
				"Queensbridge’i duo albumid minu CD-kogus, vanimad eespool."
			),
			ids: [
				"cd-mobb-deep-the-infamous",
				"cd-mobb-deep-hell-on-earth",
				"cd-mobb-deep-murda-muzik",
				"cd-mobb-deep-infamy",
				"cd-mobb-deep-amerikaz-nightmare"
			]
		},
		{
			slug: "inside-the-sleeve",
			name: t("Inside the sleeve", "Plaadiümbrise sees"),
			description: t(
				"Vinyl editions that came with something extra.",
				"Vinüülplaadid, mille ümbrises peitus veel midagi."
			),
			ids: [
				"a85b22c7-4680-40ed-a910-8cf1f51d6212",
				"vinyl-luche-dove-volano-le-aquile",
				"79712f29-fd48-499c-840e-b4daac1a09a3"
			]
		}
	];
}

export function publicShelves<T extends { id: string }>(
	catalogue: readonly T[],
	locale: Locale = "en"
) {
	const t = translator(locale);
	const current = new Map(catalogue.map(row => [row.id, row]));
	return selections(locale).flatMap(({ ids, ...shelf }) => {
		const records = ids.flatMap(id => current.get(id) ?? []);
		if (!records.length) return [];
		return [
			{
				...shelf,
				records,
				path: "/records/shelves/" + shelf.slug,
				count:
					records.length +
					(records.length === 1
						? t(" record", " plaat")
						: t(" records", " plaati"))
			}
		];
	});
}
