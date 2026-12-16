import {
	ArrowLeftIcon,
	ArrowRightIcon,
	ChevronDownIcon
} from "@heroicons/react/20/solid";
import { useLayoutEffect, useState } from "react";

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
	if (pages < 2) return null;
	return (
		<nav className="rr-pager" aria-label={label}>
			<button
				type="button"
				aria-controls="shelf-records"
				aria-label="Previous shelf page"
				disabled={page === 1}
				onClick={() => onPage(page - 1)}
			>
				<ArrowLeftIcon width={18} height={18} aria-hidden="true" />
			</button>
			<label className="rr-page-picker">
				<span aria-hidden="true">
					{page} <span>/</span> {pages}
					<ChevronDownIcon width={16} height={16} />
				</span>
				<select
					aria-label="Go to shelf page"
					aria-controls="shelf-records"
					value={page}
					onChange={event => onPage(Number(event.target.value))}
				>
					{Array.from({ length: pages }, (_, i) => (
						<option key={i} value={i + 1}>
							Page {i + 1} of {pages}
						</option>
					))}
				</select>
			</label>
			<button
				type="button"
				aria-controls="shelf-records"
				aria-label="Next shelf page"
				disabled={page === pages}
				onClick={() => onPage(page + 1)}
			>
				<ArrowRightIcon width={18} height={18} aria-hidden="true" />
			</button>
		</nav>
	);
}
