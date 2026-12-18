import { translator, type Locale } from "../../lib/i18n";
import { Poem } from "../../components/Poem";
import { DigitalArtGallery } from "../../components/art/DigitalArtGallery";
import { digitalArtFor } from "../../data/digitalArt";
import { pageMetadata } from "../../lib/metadata";
import "../../styles/digital-art.css";

export function pageMeta(locale: Locale) {
	const t = translator(locale);
	return pageMetadata(
		t("Digital art by Rait Nigol", "Rait Nigoli digikunst"),
		t(
			"Explore Rait Nigol’s digital artwork, zoom in on details, sample colours and read his poetry.",
			"Vaata Rait Nigoli digikunsti, suurenda detaile, võta pildilt värviproove ja loe tema luulet."
		),
		"/digital-art",
		locale
	);
}

export function DigitalArtPage({ locale }: { locale: Locale }) {
	const t = translator(locale);
	const digitalArt = digitalArtFor(locale);
	const featured = digitalArt[0];
	return (
		<div className="site-shell site-main digital-art">
			{featured ? (
				<DigitalArtGallery artworks={digitalArt} locale={locale} />
			) : (
				<>
					<h1>{t("Digital art", "Digikunst")}</h1>
					<p>{t("No images yet.", "Siin pole veel pilte.")}</p>
				</>
			)}
			<Poem locale={locale} />
		</div>
	);
}
