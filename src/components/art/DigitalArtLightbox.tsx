"use client";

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
	const singleImage = (props.slides?.length ?? 0) <= 1;

	return (
		<Lightbox
			{...props}
			plugins={[Zoom, Fullscreen, Download]}
			controller={{ aria: true, closeOnBackdropClick: true }}
			carousel={{ finite: true, preload: 1, imageFit: "contain" }}
			zoom={{ maxZoomPixelRatio: 1 }}
			labels={{ Download: "Download original" }}
			render={
				singleImage
					? { buttonPrev: () => null, buttonNext: () => null }
					: undefined
			}
		/>
	);
}
