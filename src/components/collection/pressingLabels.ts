import type { Locale } from "../../lib/i18n";
import type { PressingArchive } from "../../lib/pressingArchive";

type Tracks = PressingArchive["tracks"];

// Keep source order, including split tracks (1.1, 1.2), hidden tracks,
// Roman numerals and continuous side numbering such as B8. A 2LP can
// also have numbers only, in which case there is no reliable side break.
export function trackGroups(tracks: Tracks, locale: Locale) {
	const groups: { label: string; tracks: Tracks }[] = [];
	for (const track of tracks) {
		const side = /^([A-Z])(?:\d+|[IVX]+)?$/.exec(track.position)?.[1];
		const disc = /^(\d+)-\d+$/.exec(track.position)?.[1];
		let label = "";
		if (side) label = locale === "et" ? side + "-pool" : "Side " + side;
		if (disc) label = locale === "et" ? disc + ". plaat" : "Disc " + disc;
		const last = groups.at(-1);
		if (last && last.label === label) last.tracks.push(track);
		else groups.push({ label, tracks: [track] });
	}
	return groups;
}

const estonian = new Map([
	["Pressed By", "Pressis"],
	["Glass Mastered At", "Klaasmasteri valmistas"],
	["Mastered At", "Masterdas"],
	["Manufactured By", "Tootja"],
	["Made By", "Valmistaja"],
	["Lacquer Cut At", "Lakkplaadi lõikas"],
	["Mastering SID Code", "Mastering SID-kood"],
	["Mould SID Code", "Mould SID-kood"],
	["Bonus", "Lisa"],
	["Bonus Track", "Lisalugu"],
	["Bonus Track:", "Lisalugu"],
	["Bonus Cuts", "Lisalood"],
	["Deluxe Edition Tracks", "Deluxe-väljaande lisalood"],
	["UK Bonus: Video CD-ROM", "Briti väljaande lisavideod"],
	["Mould / hub text", "Tekst plaadi keskosas"],
	["Moulded", "Vormitud"],
	["A-Side: Etched", "A-pool, söövitatud"],
	["In Matrix", "Maatriksis"],
	["Hub", "Plaadi keskosa"],
	[
		"Side A (First Half) First two strings stamped WAH1202 etc etched",
		"A-pool (esimene pool). Kaks esimest koodirühma on tembeldatud, WAH1202 ja järgnev söövitatud."
	],
	[
		"Side B (Second Half) First two strings stamped WAH1202 etc etched",
		"B-pool (teine pool). Kaks esimest koodirühma on tembeldatud, WAH1202 ja järgnev söövitatud."
	]
]);

// Translate known descriptions only. Keep the actual inscriptions verbatim.
export function pressingLabel(label: string, locale: Locale) {
	if (locale === "en") return label;
	const side =
		/^(?:runout )?side ([a-z])(?: runout)?$|^([a-z])-side runout$/i.exec(
			label
		);
	if (side) return (side[1] || side[2]).toUpperCase() + "-pool";
	return (
		estonian.get(label) ??
		label
			.replace(/^Disc One, /, "1. plaat, ")
			.replace(/^Disc Two, /, "2. plaat, ")
			.replace(/^Side One - /, "1. pool, ")
			.replace(/^Side Two - /, "2. pool, ")
			.replace(/^Side ([A-Z]) label$/, "$1-poole etikett")
			.replace(/^Cat# LP(\d+)$/, "LP$1 katalooginumber")
			.replace(/^Mould print, /, "Vormijälg, ")
			.replace(/^Moulded in inner ring, /, "Siserõngasse vormitud, ")
			.replace(/^Stamped in mould area, /, "Vormialale tembeldatud, ")
			.replace(/, inner ring$/, ", siserõngas")
			.replace(/, in mould\/hub$| - in hub$/, ", plaadi keskosas")
			.replace(/\bVariants? (\d+) to (\d+)/i, "Variandid $1–$2")
			.replace(/\bVariants? (\d+, \d+)/i, "Variandid $1")
			.replace(/^Variants (\d+)$/, "Variant $1")
			.replace(/\bVariation (\d+)/i, "Variant $1")
			.replace(/\bVersion (\d+)/i, "Versioon $1")
	);
}
