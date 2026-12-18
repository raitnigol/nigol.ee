import type { Locale } from "./i18n";
import { formatNames } from "./recordPath";

const estonianFormats: typeof formatNames = {
	cd: "CD",
	vinyl: "Vinüül",
	mixed: "Komplekt"
};

export function formatName(format: keyof typeof formatNames, locale: Locale) {
	return (locale === "et" ? estonianFormats : formatNames)[format];
}

// Only translate known public wording. Keep new catalogue values and edits
// intact until their translations are ready, without changing the source data.
const values = new Map([
	["Italy", "Itaalia"],
	["Worldwide", "Ülemaailmne"],
	["US", "USA"],
	["Europe", "Euroopa"],
	["Germany, Austria, & Switzerland", "Saksamaa, Austria ja Šveits"],
	["USA & Europe", "USA ja Euroopa"],
	["Estonia", "Eesti"],
	["Gold / yellow", "Kuldne / kollane"],
	[
		"Opaque sky blue / transparent electric blue / opaque light yellow tri-colour stripe",
		"Kolmevärvilised triibud – läbipaistmatu taevasinine, läbipaistev elektrisinine ja läbipaistmatu helekollane"
	],
	["Neon yellow", "Neoonkollane"],
	["Crystal amber", "Kirgas merevaigukollane"],
	["Green marble", "Roheline marmormuster"],
	[
		"Quad-split red/yellow splatter & white/black splatter",
		"Neli sektorit, punakollane ja mustvalge pritsmemuster"
	],
	["Smoke", "Suitsuhall"],
	["White", "Valge"],
	["Black", "Must"],
	["Black / white", "Must / valge"],
	["Metallic gold", "Metallikuldne"],
	["Translucent orange", "Poolläbipaistev oranž"],
	["Gatefold", "Lahtivolditav ümbris"]
]);

const notes = new Map([
	[
		"Castles I and Castles II on quad-split splatter vinyl.",
		"„Castles I“ ja „Castles II“ neljaks sektoriks jagatud pritsmemustriga vinüülil."
	],
	[
		"Autographed gold edition, limited to 50 hand-numbered copies.",
		"Autogrammiga kuldne väljaanne. Tiraaž oli 50 käsitsi nummerdatud eksemplari."
	],
	[
		"My copy of Did You Know That There's A Tunnel Under Ocean Blvd — the record I value most in the collection.",
		"Minu eksemplar albumist „Did You Know That There's A Tunnel Under Ocean Blvd“ on mulle kogu plaadikogust kõige kallim."
	],
	["Crystal amber vinyl.", "Kirgas merevaigukollane vinüül."],
	[
		"Limited edition in a tip-on gatefold sleeve, with a fold-out insert.",
		"Piiratud tiraažiga väljaanne lahtivolditavas tip-on-ümbrises. Kaasas on voldik."
	],
	[
		"Deluxe edition on 180g double vinyl in a gatefold sleeve.",
		"Luksusväljaanne kahel 180-grammisel vinüülplaadil lahtivolditavas ümbrises."
	],
	[
		"Record Store Day 2021 edition on metallic gold vinyl, limited to 2,000 copies.",
		"Record Store Day 2021 eriväljaanne metallikuldsel vinüülil. Tiraaž oli 2000 eksemplari."
	],
	["Standard black vinyl edition.", "Tavaväljaanne mustal vinüülil."],
	[
		"25th anniversary instrumental edition on green marble vinyl.",
		"Albumi 25. aastapäevaks ilmunud instrumentaalversioon rohelisel marmormustriga vinüülil."
	],
	[
		"Limited edition on double white vinyl, with personalised coloured pencils.",
		"Piiratud tiraažiga väljaanne kahel valgel vinüülplaadil. Kaasas on eritellimusel valmistatud värvipliiatsid."
	],
	[
		"Limited-edition Quince alternative artwork pressing. Bought at A$AP Rocky’s tour in Riga, Latvia.",
		"Piiratud tiraažiga väljaanne Quince’i alternatiivse kaanekujundusega. Ostsin selle A$AP Rocky kontserdilt Lätis Riias."
	],
	["Translucent orange vinyl.", "Poolläbipaistev oranž vinüül."],
	[
		"Record Store Day Black Friday 2024 edition, limited to 3,500 copies.",
		"Record Store Day Black Friday 2024 eriväljaanne. Tiraaž oli 3500 eksemplari."
	],
	[
		"Ninth-anniversary tri-colour stripe edition.",
		"Üheksandaks aastapäevaks ilmunud kolmevärviline triibuline väljaanne."
	],
	["Smoke vinyl, cut at 45 RPM.", "Suitsuhall vinüül, mängukiirus 45 p/min."],
	[
		"Record Store Day Black Friday 2025 edition on neon yellow vinyl.",
		"Record Store Day Black Friday 2025 eriväljaanne neoonkollasel vinüülil."
	],
	[
		"Limited white vinyl edition.",
		"Piiratud tiraažiga väljaanne valgel vinüülil."
	],
	[
		"2025 tenth-anniversary double vinyl edition.",
		"Kümnendaks aastapäevaks 2025. aastal ilmunud topeltvinüül."
	],
	[
		"Limited edition with a fold-out poster and eight-page booklet.",
		"Piiratud tiraažiga väljaanne. Kaasas on lahtivolditav plakat ja kaheksaleheküljeline vihik."
	]
]);

export function recordValue(value: string, locale: Locale): string;
export function recordValue(
	value: string | null,
	locale: Locale
): string | null;
export function recordValue(value: string | null, locale: Locale) {
	return locale === "et" && value ? values.get(value) ?? value : value;
}

export function recordDescription(value: string, locale: Locale): string;
export function recordDescription(
	value: string | null,
	locale: Locale
): string | null;
export function recordDescription(value: string | null, locale: Locale) {
	return locale === "et" && value ? notes.get(value) ?? value : value;
}
