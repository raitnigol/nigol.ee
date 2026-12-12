import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/solid";
import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

export type Recovery = { retry: () => void; pending: boolean };

interface ChartProps {
	label: string;
	kind: "tracks" | "artists";
	count?: number;
	recovery?: Recovery;
	isActive?: boolean;
	onActivate?: () => void;
	children: ReactNode;
}

export function ChartCarousel({
	label,
	kind,
	count,
	recovery,
	isActive,
	onActivate,
	children
}: ChartProps) {
	const scrollRef = useRef<HTMLDivElement>(null);
	const [canScrollLeft, setCanScrollLeft] = useState(false);
	const [canScrollRight, setCanScrollRight] = useState(false);

	const updateScrollState = useCallback(() => {
		const el = scrollRef.current;
		if (!el) return;

		const { scrollLeft, scrollWidth, clientWidth } = el;
		setCanScrollLeft(scrollLeft > 4);
		setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 4);
	}, []);

	useEffect(() => {
		updateScrollState();

		const el = scrollRef.current;
		if (!el) return;

		const onScroll = () => {
			onActivate?.();
			updateScrollState();
		};

		el.addEventListener("scroll", onScroll, { passive: true });
		const resizeObserver = new ResizeObserver(updateScrollState);
		resizeObserver.observe(el);

		return () => {
			el.removeEventListener("scroll", onScroll);
			resizeObserver.disconnect();
		};
	}, [count, updateScrollState, onActivate]);

	const scrollBy = (direction: "left" | "right") => {
		const el = scrollRef.current;
		if (!el) return;

		onActivate?.();
		el.scrollBy({
			left:
				direction === "left"
					? -el.clientWidth * 0.85
					: el.clientWidth * 0.85,
			behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
				.matches
				? "instant"
				: "smooth"
		});
	};

	const handleActivate = () => onActivate?.();

	return (
		<section
			className={`group/carousel relative mb-12 min-w-0 transition-opacity duration-300 ${
				isActive ? "opacity-100" : "opacity-75 hover:opacity-90"
			}`}
			aria-label={label}
			aria-roledescription="carousel"
			onPointerDown={handleActivate}
			onFocus={handleActivate}
		>
			<div
				ref={scrollRef}
				className="overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth pb-1"
			>
				<div className="grid w-max grid-flow-col grid-rows-2 items-start gap-3 md:gap-x-4 md:gap-y-6 auto-cols-[8.25rem] xs:auto-cols-[9rem] md:auto-cols-[10rem] lg:auto-cols-[10.5rem]">
					{children}
					{/* One invisible column keeps both grid rows sized exactly like loading cards. */}
					{!count &&
						Array.from(
							{ length: count === undefined ? 16 : 2 },
							(_, i) => (
								<div
									key={i}
									aria-hidden="true"
									className={`rr-chart-tile ${
										kind === "artists"
											? "rr-chart-artist"
											: ""
									} ${
										count === undefined
											? "snap-start snap-always animate-pulse"
											: "invisible"
									}`}
								/>
							)
						)}
				</div>
			</div>
			{count === 0 && (
				<div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center text-white">
					<p role="status">
						{recovery
							? "These rankings are temporarily unavailable."
							: "No listening data for this period."}
					</p>
					{recovery && (
						<button
							type="button"
							className="rr-button"
							disabled={recovery.pending}
							onClick={recovery.retry}
						>
							{recovery.pending ? "Retrying…" : "Try again"}
						</button>
					)}
				</div>
			)}
			{(count ?? 0) > 2 && (canScrollLeft || canScrollRight) && (
				<>
					<CarouselArrow
						direction="left"
						disabled={!canScrollLeft}
						onClick={() => scrollBy("left")}
						label={`Scroll ${kind} left`}
					/>
					<CarouselArrow
						direction="right"
						disabled={!canScrollRight}
						onClick={() => scrollBy("right")}
						label={`Scroll ${kind} right`}
					/>
				</>
			)}
		</section>
	);
}

interface CarouselArrowProps {
	direction: "left" | "right";
	disabled: boolean;
	onClick: () => void;
	label: string;
}

function CarouselArrow({
	direction,
	disabled,
	onClick,
	label
}: CarouselArrowProps) {
	const Icon = direction === "left" ? ChevronLeftIcon : ChevronRightIcon;

	return (
		<button
			type="button"
			disabled={disabled}
			onClick={event => {
				event.stopPropagation();
				onClick();
			}}
			aria-label={label}
			className={`focus-ring absolute top-1/2 z-10 -translate-y-1/2 rounded-lg bg-black/60 p-2 text-white backdrop-blur-sm transition-opacity duration-200 hover:bg-black/75 ${
				direction === "left" ? "left-1 md:left-2" : "right-1 md:right-2"
			} ${
				disabled
					? "pointer-events-none opacity-0"
					: "pointer-events-none opacity-0 group-hover/carousel:pointer-events-auto group-hover/carousel:opacity-100 group-focus-within/carousel:pointer-events-auto group-focus-within/carousel:opacity-100"
			}`}
		>
			<Icon className="h-7 w-7 md:h-8 md:w-8" />
		</button>
	);
}
