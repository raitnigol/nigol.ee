import type { Locale } from "./i18n";
import type { PublishedRecord } from "./publishedRecord";
import { formatNames } from "./recordPath";

export function copyPosition(
	row: Pick<PublishedRecord, "edition">,
	locale: Locale
) {
	const group = row.edition;
	if (!group) return "";
	return locale === "et"
		? `Eksemplar ${group.number}/${group.count}`
		: `Copy ${group.number} of ${group.count}`;
}

const estonianFormats: typeof formatNames = {
	cd: "CD",
	vinyl: "Vinüül",
	mixed: "Komplekt"
};

export function formatName(format: keyof typeof formatNames, locale: Locale) {
	return (locale === "et" ? estonianFormats : formatNames)[format];
}

export function referenceLabel(
	source: PublishedRecord["references"][number],
	locale: Locale
) {
	const path = new URL(source.url).pathname;
	if (source.provider === "discogs") {
		if (path.startsWith("/master/")) {
			return locale === "et" ? "Discogsi koondkirje" : "Discogs master";
		}
		return "Discogs";
	}
	if (path.startsWith("/release-group/")) {
		return locale === "et"
			? "MusicBrainzi väljaannete rühm"
			: "MusicBrainz release group";
	}
	return "MusicBrainz";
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
	["USA, Canada & Europe", "USA, Kanada ja Euroopa"],
	["USA & Canada", "USA ja Kanada"],
	["UK", "Ühendkuningriik"],
	["UK & Europe", "Ühendkuningriik ja Euroopa"],
	["UK, Europe & US", "Ühendkuningriik, Euroopa ja USA"],
	["Finland", "Soome"],
	["Denmark", "Taani"],
	["Netherlands", "Madalmaad"],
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
	["Lilac", "Sirelililla"],
	["Gold", "Kuldne"],
	["Yellow", "Kollane"],
	["Blue/pink and pink/blue", "Sinine/roosa ja roosa/sinine"],
	["Purple", "Lilla"],
	["Red", "Punane"],
	["Orange with black splatter", "Oranž mustade pritsmetega"],
	["Transparent green", "Läbipaistev roheline"],
	["Translucent yellow", "Poolläbipaistev kollane"],
	["Printed inner sleeves", "Trükiga siseümbrised"],
	["Paper sleeve", "Paberümbris"],
	["Poly sleeve with a 10″ insert", "Kileümbris ja 10-tolline vaheleht"],
	["White anti-static inner sleeve", "Valge antistaatiline siseümbris"],
	["Gatefold", "Lahtivolditav ümbris"]
]);

const notes = new Map([
	["Includes a four-page insert.", "Kaasas on neljaleheküljeline vaheleht."],
	["Double LP pressed by GZ Media.", "GZ Media pressitud topeltvinüül."],
	[
		"Double LP with printed inner sleeves and a lyric poster.",
		"Topeltvinüül trükitud siseümbristega. Kaasas on laulusõnadega plakat."
	],
	[
		"7″ single at 45 RPM. Record Store Day 2021.",
		"Seitsmetolline singel, mängukiirus 45 p/min. Record Store Day 2021 eriväljaanne."
	],
	["Gatefold sleeve.", "Lahtivolditav ümbris."],
	[
		"40th anniversary edition on 180 g translucent yellow vinyl. Limited to 750 numbered copies.",
		"Albumi 40. aastapäevaks ilmunud väljaanne 180-grammisel poolläbipaistval kollasel vinüülil. Tiraaž oli 750 nummerdatud eksemplari."
	],
	[
		"EP in a paper sleeve with two small prints.",
		"Paberümbrises EP, kaasas kaks väikest trükipilti."
	],
	[
		"Record Store Day 2023 reissue on 180 g purple vinyl.",
		"Record Store Day 2023 kordusväljaanne 180-grammisel lillal vinüülil."
	],
	[
		"Independent record shop edition on yellow vinyl. Includes the vinyl-only track “Daily News”.",
		"Sõltumatutele plaadipoodidele mõeldud väljaanne kollasel vinüülil. Lugu „Daily News“ on ainult vinüülversioonil."
	],
	[
		"Limited edition on yellow vinyl.",
		"Piiratud tiraažiga väljaanne kollasel vinüülil."
	],
	[
		"Double LP in a gatefold sleeve.",
		"Topeltvinüül lahtivolditavas ümbrises."
	],
	["Lilac vinyl.", "Sirelililla vinüül."],
	[
		"White vinyl at 45 RPM. Record Store Day Black Friday 2022, limited to 1,500 copies.",
		"Valge vinüül, mängukiirus 45 p/min. Record Store Day Black Friday 2022 eriväljaanne. Tiraaž oli 1500 eksemplari."
	],
	[
		"Double LP with an embossed PHINE logo.",
		"Topeltvinüül, mille ümbrisele on reljeefselt pressitud PHINE logo."
	],
	[
		"First vinyl edition, limited to 750 numbered copies on gold vinyl.",
		"Albumi esimesest vinüülväljaandest pressiti kuldsel vinüülil 750 nummerdatud eksemplari."
	],
	[
		"First vinyl edition of the soundtrack. Record Store Day Black Friday 2023, limited to 1,500 purple copies.",
		"Filmimuusika esimene vinüülväljaanne ilmus Record Store Day Black Friday 2023 puhul. Tiraaž oli 1500 eksemplari lillal vinüülil."
	],
	[
		"Record Store Day Black Friday 2023 double LP on translucent orange vinyl, limited to 2,000 copies.",
		"Record Store Day Black Friday 2023 eriväljaanne kahel poolläbipaistval oranžil vinüülplaadil. Tiraaž oli 2000 eksemplari."
	],
	[
		"Red 12″ EP at 33⅓ RPM. Record Store Day Black Friday 2023.",
		"Punane 12-tolline EP, mängukiirus 33⅓ p/min. Record Store Day Black Friday 2023 eriväljaanne."
	],
	[
		"Record Store Day 2024 reissue on Lemon Pepper vinyl.",
		"Record Store Day 2024 kordusväljaanne. Vinüüli värvitoon on „Lemon Pepper“."
	],
	[
		"Heart-shaped red 7″ single at 45 RPM. Record Store Day 2024, limited to 1,000 copies.",
		"Punane südamekujuline seitsmetolline singel, mängukiirus 45 p/min. Record Store Day 2024 eriväljaanne. Tiraaž oli 1000 eksemplari."
	],
	[
		"“Fire Eyes” edition on orange vinyl with black splatter. Limited to 2,000 copies.",
		"„Fire Eyes“ eriväljaanne mustade pritsmetega oranžil vinüülil. Tiraaž oli 2000 eksemplari."
	],
	[
		"Record Store Day Black Friday 2024 reissue.",
		"Record Store Day Black Friday 2024 kordusväljaanne."
	],
	[
		"Record Store Day 2025 edition on gold vinyl in a gatefold sleeve.",
		"Record Store Day 2025 eriväljaanne kuldsel vinüülil lahtivolditavas ümbrises."
	],
	[
		"Remastered double LP on transparent green vinyl.",
		"Uuesti masterdatud väljaanne kahel läbipaistval rohelisel vinüülplaadil."
	],
	[
		"Two 45 RPM EPs in a gatefold sleeve. The blue and pink colours are reversed on the second disc. Limited to 1,500 copies.",
		"Kaks EP-d lahtivolditavas ümbrises, mängukiirus 45 p/min. Teisel plaadil on sinine ja roosa omavahel kohad vahetanud. Tiraaž oli 1500 eksemplari."
	],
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
