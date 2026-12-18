import { translator } from "../../lib/i18n";
import { useLocale } from "../useLocale";
import {
	ArrowLeftIcon,
	ArrowRightIcon,
	ChevronDownIcon
} from "@heroicons/react/20/solid";
import { useLayoutEffect, useRef, useState } from "react";

// CSS controls the grid. Read the same value in both gallery and index view
// so switching view keeps the same records on screen.
export function useShelfColumns() {
	const [columns, setColumns] = useState(5);
	useLayoutEffect(() => {
		const shelf = document.getElementById("collection");
		if (!shelf) return;
		const measure = () => {
			const count = Number(
				getComputedStyle(shelf).getPropertyValue("--rr-columns")
			);
			if (count > 0) setColumns(count);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(shelf);
		return () => observer.disconnect();
	}, []);
	return columns;
}

type PagerProps = {
	label: string;
	page: number;
	pages: number;
	onPage: (page: number) => void;
};

export function ShelfPager({ label, page, pages, onPage }: PagerProps) {
	const locale = useLocale();
	const t = translator(locale);
	const controls = useRef<HTMLElement>(null);
	const previousTop = useRef<number | null>(null);
	function move(next: number) {
		previousTop.current =
			controls.current?.getBoundingClientRect().top ?? null;
		onPage(next);
	}

	// Keep the initiating controls under the pointer, even for long titles
	// and the short last page. Do this before paint without moving focus.
	useLayoutEffect(() => {
		const top = previousTop.current;
		previousTop.current = null;
		if (top === null || !controls.current) return;
		// Round both positions separately so fractional pixels do not accumulate.
		const delta =
			Math.round(controls.current.getBoundingClientRect().top) -
			Math.round(top);
		if (delta) window.scrollBy({ top: delta, behavior: "instant" });
	}, [page]);
	if (pages < 2) return null;
	return (
		<nav ref={controls} className="rr-pager" aria-label={label}>
			<button
				type="button"
				aria-controls="shelf-records"
				aria-label={t("Previous shelf page", "Eelmine lehekülg")}
				disabled={page === 1}
				onClick={() => move(page - 1)}
			>
				<ArrowLeftIcon width={18} height={18} aria-hidden="true" />
			</button>
			<label className="rr-page-picker">
				<span aria-hidden="true">
					<b>{page}</b> <span>/</span> {pages}
					<ChevronDownIcon width={16} height={16} />
				</span>
				<select
					aria-label={t("Go to shelf page", "Vali riiuli lehekülg")}
					aria-controls="shelf-records"
					value={page}
					onChange={event => move(Number(event.target.value))}
				>
					{Array.from({ length: pages }, (_, i) => (
						<option key={i} value={i + 1}>
							{t(
								`Page ${i + 1} of ${pages}`,
								`Lehekülg ${i + 1} / ${pages}`
							)}
						</option>
					))}
				</select>
			</label>
			<button
				type="button"
				aria-controls="shelf-records"
				aria-label={t("Next shelf page", "Järgmine lehekülg")}
				disabled={page === pages}
				onClick={() => move(page + 1)}
			>
				<ArrowRightIcon width={18} height={18} aria-hidden="true" />
			</button>
		</nav>
	);
}
