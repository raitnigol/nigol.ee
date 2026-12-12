import type { ReactNode } from "react";
import { storageKey } from "../../components/collection/collectionPosition";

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
		const controller = new AbortController();
		preview.watch = controller;
		// If loading is slow, release the CSS but still respect early input.
		const release = () => { sheet.disabled = true; };
		const interrupt = () => {
			controller.abort();
			release();
		};
		window.setTimeout(release, 3000);
		for (const type of ["wheel", "pointerdown", "touchstart", "keydown", "hashchange"])
			window.addEventListener(type, interrupt, {capture:true, passive:true, signal:controller.signal});
		window.addEventListener("resize", release, {once:true,signal:controller.signal});
		const px = n => Number.isFinite(n) ? n + "px" : "auto";
		const rule = (selector, styles) => sheet.insertRule(selector + "{" + styles + "}", sheet.cssRules.length);
		const tiles = (left, top) => layout.tiles.map(([x, y, w, h]) =>
			"linear-gradient(#171719,#171719) " + px(x - left) + " " + px(y - top) + "/" + px(w) + " " + px(h) + " no-repeat"
		).join(",") || "none";

		// Even at a new width, do not animate native restoration past the saved copy.
		rule("html", "scroll-behavior:auto");
		if (layout?.width !== innerWidth) {
			// A previous row at this coordinate might be an entirely different
			// album. Keep a responsive preview until fonts and the saved row are ready.
			if (typeof saved.anchor?.copyId === "string" && Number.isFinite(saved.anchor.offset))
				rule("#shelf-reflow", "display:grid");
			return;
		}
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
			rule("#collection .rr-catalogue, #collection .rr-more", "visibility:hidden");
			rule("#collection", "background:" + tiles(layout.left, layout.top));
		}
	} catch {}
})();
`;

export default function CollectionLayout({
	children
}: {
	children: ReactNode;
}) {
	return (
		<>
			<style id="shelf-preview" />
			<script dangerouslySetInnerHTML={{ __html: prepareReload }} />
			<div id="shelf-reflow" hidden role="status">
				<span>Restoring your shelf…</span>
			</div>
			{children}
		</>
	);
}
