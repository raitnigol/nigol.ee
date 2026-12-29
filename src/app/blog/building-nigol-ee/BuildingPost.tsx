import { IntentLink } from "../../../components/IntentLink";
import { firstPost } from "../../../data/writing";
import { translator, type Locale } from "../../../lib/i18n";
import { recordPath } from "../../../lib/recordPath";
import { BlogArticle, articleMetadata } from "../BlogArticle";

export const getMetadata = (locale: Locale) =>
	articleMetadata(firstPost, locale);

export function BuildingPost({ locale }: { locale: Locale }) {
	const t = translator(locale);
	const vinyl = recordPath(
		"vinyl-lana-del-rey-did-you-know-that-theres-a-tunnel-under-ocean-blvd"
	);
	return (
		<BlogArticle post={firstPost} locale={locale}>
			<p>
				{t(
					"I own three copies of Lana Del Rey’s",
					"Mul on Lana Del Rey albumist"
				)}{" "}
				<em lang="en">
					Did you know that there’s a tunnel under Ocean Blvd
				</em>
				{t(
					". Two on vinyl, one on CD. That gave me a small problem when I built the shelf on nigol.ee. If I added all three in one go, they could take up three of the four spots on the homepage.",
					" kolm eksemplari. Kaks vinüülil ja üks CD-l. Kui tegin nigol.ee-le plaadiriiulit, tekkis mul väike mure. Kui lisaksin kõik kolm korraga, võiks üks album võtta avalehel neljast kohast kolm."
				)}
			</p>
			<p>
				{t(
					"I could hide duplicates by album title, but then I’d have a collection that couldn’t tell me how many records I own.",
					"Võiksin sama pealkirjaga plaadid lihtsalt üheks lugeda, aga siis ei saaks ma omaenda kogust teada, mitu plaati mul on."
				)}
			</p>
			<h2>
				{t("One album, three copies", "Üks album, kolm eksemplari")}
			</h2>
			<p>
				{locale === "en" && "The "}
				<IntentLink href="/#shelf-heading">
					{t("homepage", "Avaleht")}
				</IntentLink>{" "}
				{t(
					"starts at the newest end of the shelf and works backwards until it finds four different albums with covers. It checks the artist as well as the title. A capital letter or a curly apostrophe won’t earn Lana a second spot.",
					"alustab viimati lisatud plaatidest ja liigub ajas tagasi, kuni leiab neli eri albumit, millel on kaanepilt olemas. Lisaks pealkirjale võrdleb ta ka esitaja nime. Suur algustäht või teistsugune ülakoma ei anna Lanale teist kohta."
				)}
			</p>
			<p>
				<IntentLink href="/physical-media?q=Ocean%20Blvd#collection">
					{t(
						"Search the shelf for Ocean Blvd",
						"Otsi riiulilt „Ocean Blvd“"
					)}
				</IntentLink>{" "}
				{t(
					"and you’ll see all three. This is where the smaller print on the sleeve matters.",
					"ja näed kõiki kolme. Siin muutub oluliseks ka see, mis on ümbrisel väikeses kirjas."
				)}
			</p>
			<h2>{t("Which pressing?", "Milline press?")}</h2>
			<p>
				{t(
					"The black vinyl in the gatefold sleeve is",
					"Lahtivolditava ümbrisega musta vinüülplaadi katalooginumber on"
				)}{" "}
				<IntentLink
					href={recordPath("c0a89f27-ceb6-476e-9031-cdfdfdbfdb67")}
				>
					<code>4859191</code>
				</IntentLink>
				{t(
					". The vinyl copy that means the most to me is",
					". Mulle kõige kallima vinüülplaadi katalooginumber on"
				)}{" "}
				<IntentLink href={vinyl}>
					<code>5553396</code>
				</IntentLink>
				{t(
					". Each number identifies a different edition, so each gets a link of its own.",
					". Need numbrid tähistavad eri väljaandeid, nii et kummalgi on oma link."
				)}
			</p>
			<p>
				{t(
					"The CD is now listed under",
					"Nüüd on kogus kirjas ka CD katalooginumber"
				)}{" "}
				<IntentLink
					href={recordPath(
						"cd-lana-del-rey-did-you-know-that-theres-a-tunnel-under-ocean-blvd"
					)}
				>
					<code>4859175</code>
				</IntentLink>
				{t(
					". Spotify can fill in the track list, but it can’t tell me which pressing I have. You can see all three numbers when you",
					". Spotifyst saan küll lugude nimekirja, aga mitte seda, milline press mul on. Kõiki kolme numbrit näed, kui"
				)}{" "}
				<IntentLink href={vinyl + "#editions"}>
					{t("compare the editions", "väljaandeid võrdled")}
				</IntentLink>
				.
			</p>
			<p>
				{t(
					"If I bought a second copy of the black vinyl tomorrow, the",
					"Kui ostaksin homme veel ühe samasuguse musta vinüülplaadi, kasvaks"
				)}{" "}
				<IntentLink href="/physical-media#collection-history">
					{t("history graph", "ajaloo graafikul")}
				</IntentLink>{" "}
				{t(
					"would go up by one. I’d have four copies, three editions and still just one album to show you on the homepage.",
					"plaatide arv ühe võrra. Mul oleks neli eksemplari ja kolm väljaannet, aga avalehel näitaksin sulle endiselt ainult üht albumit."
				)}
			</p>
		</BlogArticle>
	);
}
