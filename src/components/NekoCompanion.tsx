"use client";

import { NekoFace } from "./NekoFace";
import { translator } from "../lib/i18n";
import { useLocale } from "./useLocale";
import { useEffect, useState, useRef } from "react";
import type { Neko } from "neko-ts";

export function NekoCompanion() {
	const t = translator(useLocale());
	const [asleep, setAsleep] = useState(false);
	const interacted = useRef(false);
	const label = asleep
		? t("Wake Neko", "Ärata Neko")
		: t("Let Neko sleep", "Pane Neko magama");
	useEffect(() => {
		if (asleep) return;
		const preference = window.matchMedia(
			"(pointer: fine) and (prefers-reduced-motion: no-preference)"
		);
		let cat: Neko | undefined;
		let disposed = false;
		const mount = async () => {
			if (!preference.matches || disposed || cat) return;
			const { Neko, NekoSizeVariations } = await import("neko-ts");
			if (!preference.matches || disposed || cat) return;
			const sleeve = document
				.querySelector(".home-project__record")
				?.getBoundingClientRect();
			// Start at the edge of the LP when the visitor is still at the intro.
			const perch =
				sleeve && sleeve.top > 48 && sleeve.bottom < window.innerHeight
					? {
							x: sleeve.right + sleeve.width * 0.3,
							y: sleeve.top + 2
					  }
					: { x: window.innerWidth / 2, y: window.innerHeight / 2 };
			cat = new Neko({
				nekoSize: NekoSizeVariations.LARGE,
				speed: 10,
				animationSpeed: 116,
				defaultState: "awake",
				origin: perch
			});
		};
		const onChange = () => {
			if (preference.matches) void mount();
			else {
				cat?.destroy();
				cat = undefined;
			}
		};
		const timer = window.setTimeout(
			onChange,
			interacted.current ? 0 : 2500
		);
		preference.addEventListener("change", onChange);
		return () => {
			disposed = true;
			clearTimeout(timer);
			preference.removeEventListener("change", onChange);
			cat?.destroy();
		};
	}, [asleep]);
	return (
		<button
			className="neko-switch focus-ring"
			type="button"
			aria-label={label}
			title={label}
			onClick={() => {
				interacted.current = true;
				setAsleep(!asleep);
			}}
		>
			<NekoFace asleep={asleep} />
		</button>
	);
}
