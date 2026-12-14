import { KiviArchive } from "../../../components/KiviArchive";
import { kiviArtShow } from "../../../data/pohhu";
import { artworkMetadata, pageMetadata } from "../../../lib/metadata";
import "../../../styles/music-modern.css";
const images = [...kiviArtShow.gallery].sort(
	(a, b) => Number(!!a.banner) - Number(!!b.banner)
);
export const metadata = artworkMetadata(
	pageMetadata(
		"Kivi Baar · $.pohhu¥",
		"Photos and poster from the $.pohhu¥ art show in Tartu, 7 January 2026.",
		"/music/kivi-baar"
	),
	images[0].image,
	images[0].alt
);
export default function KiviPage() {
	return (
		<article className="site-shell site-main collective music-archive">
			<nav className="music-subnav">
				<a href="/music#pohhu-kivi-art-show">← $.pohhu¥ events</a>
				<a href="/digital-art">Digital art →</a>
			</nav>
			<KiviArchive items={images} />
			<div className="kivi-notes">
				<div className="collective-prose">
					{kiviArtShow.paragraphs.map(line => (
						<p key={line}>{line}</p>
					))}
				</div>
				<div className="collective-event-links">
					{kiviArtShow.links.map(link => (
						<a
							key={link.href}
							className="collective-link"
							href={link.href}
						>
							{link.caption} ↗
						</a>
					))}
				</div>
			</div>
		</article>
	);
}
