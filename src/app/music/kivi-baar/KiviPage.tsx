import { translator, type Locale, localPath } from "../../../lib/i18n";
import { KiviArchive } from "../../../components/KiviArchive";
import { kiviArtShowFor } from "../../../data/pohhu";
import { artworkMetadata, pageMetadata } from "../../../lib/metadata";
import "../../../styles/music-modern.css";
function gallery(locale: Locale) {
	const show = kiviArtShowFor(locale);
	const images = [...show.gallery].sort(
		(a, b) => Number(!!a.banner) - Number(!!b.banner)
	);
	return { ...show, images };
}
export function pageMeta(locale: Locale) {
	const t = translator(locale);
	const { images } = gallery(locale);
	return artworkMetadata(
		pageMetadata(
			"Kivi Baar · $.pohhu¥",
			t(
				"Photos and poster from the $.pohhu¥ art show in Tartu, 7 January 2026.",
				"7. jaanuaril 2026 Tartus Kivi Baaris avatud $.pohhu¥ kunstinäituse fotod ja plakat."
			),
			"/music/kivi-baar",
			locale
		),
		images[0].image,
		images[0].alt
	);
}
export function KiviPage({ locale }: { locale: Locale }) {
	const t = translator(locale);
	const show = gallery(locale);
	return (
		<article className="site-shell site-main collective music-archive">
			<nav className="music-subnav">
				<a href={localPath("/music#pohhu-kivi-art-show", locale)}>
					← {t("$.pohhu¥ events", "$.pohhu¥ üritused")}
				</a>
				<a href={localPath("/digital-art", locale)}>
					{t("Digital art", "Digikunst")} →
				</a>
			</nav>
			<KiviArchive items={show.images} />
			<div className="kivi-notes">
				<div className="collective-prose">
					{show.paragraphs.map(line => (
						<p key={line}>{line}</p>
					))}
				</div>
				<div className="collective-event-links">
					{show.links.map(link => (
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
