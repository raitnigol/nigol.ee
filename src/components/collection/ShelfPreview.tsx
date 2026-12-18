import { type Locale, translator } from "../../lib/i18n";
import { storageKey } from "./collectionPosition";

// Run before the loading boundary paints. These rules only hold the measured
// boxes until the real shelf and fonts are ready. Accept numbers, never saved
// markup or arbitrary CSS, and fail open if hydration is interrupted.
const prepareReload = `
(() => {
	try {
		if (performance.getEntriesByType("navigation")[0]?.type !== "reload") return;
		const saved = JSON.parse(sessionStorage.getItem("${storageKey}"));
		const layout = saved?.layout;
		if (saved?.url !== location.href || !Number.isFinite(saved.y) || saved.y <= 0) return;

		const preview = document.getElementById("shelf-preview");
		const sheet = preview.sheet;
		const rule = (selector, styles) => sheet.insertRule(selector + "{" + styles + "}", sheet.cssRules.length);
		const controller = new AbortController();
		preview.watch = controller;
		const sameWidth = layout?.width === innerWidth;
		const release = () => { sheet.disabled = true; };
		const interrupt = event => {
			controller.abort();
			// Keep the measured height through a scroll so the browser does
			// not clamp the reader's new position before hydration.
			if (!sameWidth || !layout.custom || event.type === "hashchange" || event.key === "Escape")
				return release();
			// The saved tiles only cover the original viewport. Show a small
			// status if the reader moves past them before the records arrive.
			rule("#shelf-reflow", "display:block;inset:auto 0 1rem;margin:auto;width:fit-content;padding:.5rem 1rem;pointer-events:none");
			rule("#shelf-reflow::after", "display:none");
		};
		// The shelf normally releases the preview in its layout effect. Only
		// start the fallback clock once the document and its scripts have loaded.
		window.addEventListener("load", () => window.setTimeout(release, 3000), {once:true});
		for (const type of ["wheel", "pointerdown", "touchstart", "keydown", "hashchange"])
			window.addEventListener(type, interrupt, {capture:true, passive:true, signal:controller.signal});
		window.addEventListener("resize", release, {once:true,signal:controller.signal});
		const px = n => Number.isFinite(n) ? n + "px" : "auto";
		const tiles = (left, top) => layout.tiles.map(([x, y, w, h]) =>
			"linear-gradient(#171719,#171719) " + px(x - left) + " " + px(y - top) + "/" + px(w) + " " + px(h) + " no-repeat"
		).join(",") || "none";

		// Even at a new width, do not animate native restoration past the saved copy.
		rule("html", "scroll-behavior:auto");
		const hasAnchor = typeof saved.anchor?.copyId === "string" && Number.isFinite(saved.anchor.offset);
		if (!sameWidth) {
			// A previous row at this coordinate might be an entirely different
			// album. Keep a responsive preview until fonts and the saved row are ready.
			if (hasAnchor)
				rule("#shelf-reflow", "display:grid");
			return;
		}
		// Some browsers withhold the streamed shelf until the scripts arrive.
		// Avoid showing its top row for one frame before native restoration.
		if (hasAnchor) window.setTimeout(() => {
			if (!sheet.disabled && !controller.signal.aborted &&
				!document.getElementById("physical-media")?.getClientRects().length)
				rule("#shelf-reflow", "display:grid");
		}, 3000);
		rule(".site-header", "height:" + px(layout.header));
		rule("#collection-loading", "height:" + px(layout.height) + ";background:" + tiles(0,0));
		rule("#collection", "height:" + px(layout.shelf) + ";overflow:clip");
		if (layout.listening) rule("#listening .rr-listening-content", "height:" + px(layout.listening) + ";overflow:clip");
		rule("#collection .rr-grid", "grid-template-rows:" + layout.rows.map(px).join(" "));
		layout.headings.forEach((h, i) => rule(
			"#spotify-listening .physical-media-spotify > section:nth-of-type(" + (i+1) + ") h3",
			"height:" + px(h)
		));
		if (layout.custom) {
			rule("#collection .rr-catalogue, #collection .rr-page-end", "visibility:hidden");
			rule("#collection", "background:" + tiles(layout.left, layout.top));
		}
	} catch {}
})();
`;

export function ShelfPreview({
	nonce,
	locale
}: {
	nonce?: string;
	locale: Locale;
}) {
	const t = translator(locale);
	return (
		<>
			<style nonce={nonce} id="shelf-preview" />
			<script
				nonce={nonce}
				dangerouslySetInnerHTML={{ __html: prepareReload }}
			/>
			<div id="shelf-reflow" hidden role="status">
				<span>
					{t("Restoring your shelf…", "Taastan riiulivaadet…")}
				</span>
			</div>
		</>
	);
}
