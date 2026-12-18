import { type Locale, translator } from "../../lib/i18n";
import { statSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";
import ServerPhotoAlbum from "react-photo-album/server";
import "react-photo-album/rows.css";

import type { DigitalArtwork } from "../../data/digitalArt";
import { artworkHash, fullView } from "../../lib/artwork";
import { DigitalArtViewer } from "./DigitalArtViewer";

export function DigitalArtGallery({
	artworks,
	locale
}: {
	locale: Locale;
	artworks: readonly DigitalArtwork[];
}) {
	const works = artworks.map(work => ({
		...work,
		bytes: statSync(join(process.cwd(), "src/assets/art", work.fileName))
			.size
	}));

	return (
		<>
			<DigitalArtViewer works={works} />
			{works.length > 1 && (
				<nav
					aria-label={translator(locale)(
						"All artworks",
						"Kõik teosed"
					)}
					className="art-index"
				>
					<ServerPhotoAlbum
						layout="rows"
						photos={works.map(work => ({
							...work.image,
							alt: work.alt,
							href: artworkHash(work, fullView),
							label:
								translator(locale)("View ", "Vaata – ") +
								(work.title ?? work.alt)
						}))}
						breakpoints={[320, 640, 960, 1280]}
						targetRowHeight={180}
						spacing={16}
						render={{
							image: ({ alt = "", sizes }, { photo }) => (
								<Image src={photo} alt={alt} sizes={sizes} />
							)
						}}
					/>
				</nav>
			)}
		</>
	);
}
