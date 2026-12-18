"use client";
import { useLocale } from "../useLocale";
import { translator } from "../../lib/i18n";

import Lightbox, {
	type LightboxExternalProps
} from "yet-another-react-lightbox";
import Download from "yet-another-react-lightbox/plugins/download";
import Fullscreen from "yet-another-react-lightbox/plugins/fullscreen";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";

export default function DigitalArtLightbox(
	props: Pick<LightboxExternalProps, "open" | "index" | "slides" | "close">
) {
	const locale = useLocale();
	const t = translator(locale);
	const singleImage = (props.slides?.length ?? 0) <= 1;

	return (
		<Lightbox
			{...props}
			plugins={[Zoom, Fullscreen, Download]}
			controller={{ aria: true, closeOnBackdropClick: true }}
			carousel={{ finite: true, preload: 1, imageFit: "contain" }}
			zoom={{ maxZoomPixelRatio: 1 }}
			labels={{
				Download: t("Download original", "Laadi originaal alla"),
				Close: t("Close", "Sulge"),
				Previous: t("Previous", "Eelmine"),
				Next: t("Next", "Järgmine"),
				"Zoom in": t("Zoom in", "Suurenda"),
				"Zoom out": t("Zoom out", "Vähenda"),
				"Enter Fullscreen": t("Enter Fullscreen", "Ava täisekraanil"),
				"Exit Fullscreen": t("Exit Fullscreen", "Välju täisekraanilt"),
				Lightbox: t("Lightbox", "Pildivaatur"),
				Carousel: t("Carousel", "Karussell"),
				Slide: t("Slide", "Pilt"),
				"Photo gallery": t("Photo gallery", "Pildigalerii"),
				"{index} of {total}": t(
					"{index} of {total}",
					"{index} / {total}"
				)
			}}
			render={
				singleImage
					? { buttonPrev: () => null, buttonNext: () => null }
					: undefined
			}
		/>
	);
}
