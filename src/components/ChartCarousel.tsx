import { ArrowLeftIcon, ArrowRightIcon } from "@heroicons/react/24/outline";
import {
	useEffect,
	useRef,
	useState,
	type PointerEvent,
	type ReactNode
} from "react";
import type { RankedArtist, RankedTrack } from "../lib/listeningHistory";
import { ChartCard } from "./ChartCard";
import { translator } from "../lib/i18n";
import { useLocale } from "./useLocale";
import { ListeningRetry, type Recovery } from "./ListeningRetry";

interface ChartProps {
	kind: "tracks" | "artists";
	period: string;
	items?: RankedTrack[] | RankedArtist[];
	recovery?: Recovery;
	footer?: ReactNode;
	onActivate: () => void;
}

type Drag = {
	id: number;
	x: number;
	left: number;
};

// Use the actual card spacing, including fractional widths at browser zoom.
function pageSize(rail: HTMLElement) {
	const gap = parseFloat(getComputedStyle(rail).columnGap);
	const step = rail.firstElementChild!.getBoundingClientRect().width + gap;
	const size = Math.round((rail.clientWidth + gap) / step);
	const start = Math.max(
		0,
		Math.min(
			rail.childElementCount - size,
			Math.round(rail.scrollLeft / step)
		)
	);
	return { start, size, step };
}

function goTo(rail: HTMLElement, index: number, step: number) {
	rail.scrollTo({
		left: index * step,
		behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
			? "instant"
			: "smooth"
	});
}

export function ChartCarousel({
	kind,
	period,
	items,
	footer,
	recovery,
	onActivate
}: ChartProps) {
	const railRef = useRef<HTMLDivElement>(null);
	const drag = useRef<Drag | null>(null);
	const [page, setPage] = useState({ start: 0, size: 0 });
	const count = items?.length;
	const t = translator(useLocale());
	const noun = t(kind, kind === "tracks" ? "lood" : "artistid");
	const title = t(`Top ${kind}`, `Enim kuulatud ${noun}`);
	const scrollable = !!count && page.size > 0 && count > page.size;
	const end = page.start + page.size;

	useEffect(() => {
		const rail = railRef.current;
		if (!rail || !count || count < 2) return;
		const measure = () => {
			const { start, size } = pageSize(rail);
			setPage(old =>
				old.start === start && old.size === size ? old : { start, size }
			);
		};
		const observer = new ResizeObserver(measure);
		observer.observe(rail);
		observer.observe(rail.firstElementChild!);
		rail.addEventListener("scroll", measure, { passive: true });
		return () => {
			observer.disconnect();
			rail.removeEventListener("scroll", measure);
		};
	}, [count]);

	function turn(direction: number) {
		const rail = railRef.current!;
		const { start, size, step } = pageSize(rail);
		goTo(rail, start + direction * size, step);
	}

	// Capture only once the mouse actually moves. A click still opens Spotify,
	// and touchscreens and trackpads keep native momentum and scroll snapping.
	function move(event: PointerEvent<HTMLDivElement>) {
		const start = drag.current;
		if (!start || start.id !== event.pointerId) return;
		const rail = event.currentTarget;
		const distance = start.x - event.clientX;
		if (!rail.hasPointerCapture(start.id)) {
			if (Math.abs(distance) < 6) return;
			rail.setPointerCapture(start.id);
			rail.dataset.dragging = "";
		}
		rail.scrollLeft = start.left + distance;
	}

	function finish(event: PointerEvent<HTMLDivElement>) {
		const start = drag.current;
		if (!start || start.id !== event.pointerId) return;
		drag.current = null;
		const rail = event.currentTarget;
		if (rail.dataset.dragging === undefined) return;
		const { step, start: nearest } = pageSize(rail);
		const first = Math.round(start.left / step);
		const delta = rail.scrollLeft - start.left;
		delete rail.dataset.dragging;
		// A short deliberate swipe should still advance a full card.
		const target =
			nearest === first && Math.abs(delta) > 32
				? first + Math.sign(delta)
				: nearest;
		goTo(rail, target, step);
	}

	return (
		<section
			className={`rr-chart rr-chart--${kind}`}
			aria-label={`${title}, ${period.toLowerCase()}`}
			aria-roledescription={t("carousel", "karussell")}
			data-recovery-scope=""
			onPointerDown={onActivate}
			onFocus={onActivate}
			onWheel={event => {
				if (event.deltaX) onActivate();
			}}
		>
			<div className="rr-chart-heading">
				<h3 className="rr-subheading">
					{title} <span>{period}</span>
				</h3>
				{scrollable && (
					<div className="rr-chart-controls">
						<span
							className="rr-chart-range"
							aria-live="polite"
							aria-atomic="true"
						>
							{page.start + 1}–{end} <span>/ {count}</span>
						</span>
						<button
							type="button"
							aria-label={`${t(
								"Previous",
								"Eelmised"
							)} ${noun}, ${period.toLowerCase()}`}
							disabled={page.start <= 0}
							onClick={() => turn(-1)}
						>
							<ArrowLeftIcon aria-hidden="true" />
						</button>
						<button
							type="button"
							aria-label={`${t(
								"Next",
								"Järgmised"
							)} ${noun}, ${period.toLowerCase()}`}
							disabled={end >= count}
							onClick={() => turn(1)}
						>
							<ArrowRightIcon aria-hidden="true" />
						</button>
					</div>
				)}
			</div>
			<div className="rr-chart-body">
				<div
					ref={railRef}
					className="rr-chart-rail no-scrollbar"
					data-scrollable={scrollable || undefined}
					onPointerDown={event => {
						if (
							!scrollable ||
							event.pointerType !== "mouse" ||
							event.button !== 0
						)
							return;
						drag.current = {
							id: event.pointerId,
							x: event.clientX,
							left: event.currentTarget.scrollLeft
						};
					}}
					onPointerMove={move}
					onPointerUp={finish}
					onPointerCancel={finish}
					onLostPointerCapture={finish}
					onPointerLeave={event => {
						if (
							!event.currentTarget.hasPointerCapture(
								event.pointerId
							)
						)
							finish(event);
					}}
					onKeyDown={event => {
						if (
							!count ||
							event.metaKey ||
							event.ctrlKey ||
							event.altKey
						)
							return;
						const rail = event.currentTarget;
						const current = Array.prototype.indexOf.call(
							rail.children,
							event.target
						);
						if (current === -1) return;
						const targets: Record<string, number> = {
							Home: 0,
							End: count - 1,
							ArrowLeft: current - 1,
							ArrowRight: current + 1
						};
						if (!(event.key in targets)) return;
						event.preventDefault();
						const card = rail.children[targets[event.key]] as
							| HTMLElement
							| undefined;
						card?.focus();
					}}
				>
					{items?.map((item, index) => (
						<ChartCard key={item.id} rank={index + 1} item={item} />
					))}
					{!count &&
						Array.from(
							{ length: count === undefined ? 6 : 1 },
							(_, index) => (
								<div
									key={index}
									aria-hidden="true"
									className={`rr-chart-tile ${
										count === 0
											? "invisible"
											: "animate-pulse"
									}`}
								/>
							)
						)}
				</div>
				{count === 0 && (
					<div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center text-white">
						<p role="status" tabIndex={-1} data-chart-message="">
							{recovery
								? t(
										"These rankings are temporarily unavailable.",
										"Edetabel pole praegu saadaval."
								  )
								: t(
										"No listening data for this period.",
										"Selle aja kohta pole kuulamisandmeid."
								  )}
						</p>
						{recovery && <ListeningRetry recovery={recovery} />}
					</div>
				)}
			</div>
			{footer}
		</section>
	);
}
