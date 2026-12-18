"use client";

import { useEffect, useRef } from "react";

export function ReadingProgress({ label }: { label: string }) {
	const ref = useRef<HTMLProgressElement>(null);
	useEffect(() => {
		const meter = ref.current;
		const article = meter?.closest("article");
		if (!meter || !article) return;
		let frame = 0;
		function measure() {
			if (!article || !meter) return;
			frame = 0;
			// Reach 100% as the last line appears, independent of footer height.
			const distance =
				window.scrollY +
				article.getBoundingClientRect().bottom -
				window.innerHeight;
			meter.hidden = distance <= 0;
			meter.value =
				distance > 0
					? Math.max(0, Math.min(1, window.scrollY / distance))
					: 1;
		}
		function schedule() {
			if (!frame) frame = window.requestAnimationFrame(measure);
		}
		const size = new ResizeObserver(schedule);
		size.observe(article);
		window.addEventListener("scroll", schedule, { passive: true });
		window.addEventListener("resize", schedule);
		measure();
		return () => {
			window.removeEventListener("scroll", schedule);
			window.removeEventListener("resize", schedule);
			size.disconnect();
			window.cancelAnimationFrame(frame);
		};
	}, []);
	return (
		<progress
			className="reading-progress"
			aria-label={label}
			ref={ref}
			hidden
			value={0}
			max={1}
		/>
	);
}
