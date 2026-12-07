import Image from "next/image";
import { digitalArt } from "../../data/digitalArt";
import { pageMetadata } from "../../lib/metadata";
import "../../styles/digital-art.css";

export const metadata = pageMetadata(
	"Digital art",
	"Digital artwork by Rait Nigol.",
	"/digital-art"
);

export default function DigitalArtPage() {
	return (
		<div className="site-shell site-main">
			<section
				className="digital-art"
				aria-labelledby="digital-art-title"
			>
				<header className="digital-art__header">
					<h1 id="digital-art-title">Digital art</h1>
				</header>

				{digitalArt.length === 0 ? (
					<p className="digital-art__empty">No images yet.</p>
				) : (
					<ul
						className="digital-art__grid"
						aria-label="Digital artwork"
					>
						{digitalArt.map(artwork => (
							<li key={artwork.image}>
								<figure>
									<a
										href={artwork.image}
										className="digital-art__image focus-ring"
										aria-label={`View ${
											artwork.title || artwork.alt
										}`}
									>
										<Image
											src={artwork.image}
											alt={artwork.alt}
											width={artwork.width}
											height={artwork.height}
											sizes="(min-width: 85rem) 27rem, (min-width: 68rem) 31vw, (min-width: 42rem) 47vw, 95vw"
										/>
									</a>
									{(artwork.title ||
										artwork.year !== undefined) && (
										<figcaption>
											{artwork.title && (
												<span>{artwork.title}</span>
											)}
											{artwork.year !== undefined && (
												<span className="digital-art__year">
													{artwork.year}
												</span>
											)}
										</figcaption>
									)}
								</figure>
							</li>
						))}
					</ul>
				)}
			</section>
		</div>
	);
}
