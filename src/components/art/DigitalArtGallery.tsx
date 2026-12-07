import Image from "next/image";
import ServerPhotoAlbum from "react-photo-album/server";
import "react-photo-album/rows.css";

import type { DigitalArtwork } from "../../data/digitalArt";
import { ArtworkLink, DigitalArtViewer } from "./DigitalArtViewer";

export function DigitalArtGallery({
	artworks
}: {
	artworks: readonly DigitalArtwork[];
}) {
	const photos = artworks.map(({ image, alt, title, year }) => ({
		...image,
		alt,
		title,
		year,
		href: image.src,
		label: `View ${title || alt}`
	}));
	const slides = photos.map(({ src, width, height, alt }) => ({
		src,
		width,
		height,
		alt,
		download: src
	}));
	const containerSize =
		"calc(min(100vw, 85rem) - 2 * clamp(1rem, 2.5vw, 2.75rem))";
	const singleImage = photos.length === 1;

	return (
		<DigitalArtViewer slides={slides}>
			<ServerPhotoAlbum
				layout="rows"
				photos={photos}
				breakpoints={[320, 640, 960, 1280]}
				targetRowHeight={360}
				spacing={24}
				classNames={{
					container: singleImage
						? "digital-art__gallery digital-art__gallery--single"
						: "digital-art__gallery"
				}}
				sizes={{
					size: singleImage
						? `min(35rem, ${containerSize})`
						: containerSize
				}}
				render={{
					link: (props, { index }) => (
						<ArtworkLink {...props} index={index} />
					),
					image: ({ alt = "", sizes }, { photo, width, height }) => (
						<div
							className="digital-art__image"
							style={{ aspectRatio: `${width} / ${height}` }}
						>
							<Image
								fill
								src={photo}
								alt={alt}
								sizes={sizes}
								quality={90}
								placeholder={
									photo.blurDataURL ? "blur" : "empty"
								}
							/>
						</div>
					),
					extras: (_, { photo }) =>
						photo.title || photo.year !== undefined ? (
							<span className="digital-art__caption">
								{photo.title && <span>{photo.title}</span>}
								{photo.year !== undefined && (
									<span className="digital-art__year">
										{photo.year}
									</span>
								)}
							</span>
						) : null
				}}
			/>
		</DigitalArtViewer>
	);
}
