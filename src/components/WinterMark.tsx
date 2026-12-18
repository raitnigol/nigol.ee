import { useSyncExternalStore } from "react";
import { tallinnWinter } from "../lib/winter";

function onReturn(notify: () => void) {
	document.addEventListener("visibilitychange", notify);
	return () => document.removeEventListener("visibilitychange", notify);
}

// Leave the dot and wordmark intact. The frost sits in the space above it.
export function WinterMark() {
	const winter = useSyncExternalStore(onReturn, tallinnWinter, () => false);
	return winter ? (
		<svg
			className="winter-mark"
			viewBox="0 0 16 16"
			width="12"
			height="12"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeWidth="1.5"
			aria-hidden="true"
		>
			{[0, 60, 120].map(angle => (
				<path
					key={angle}
					transform={"rotate(" + angle + " 8 8)"}
					d="M8 1v14M6 2l2 2 2-2M6 14l2-2 2 2"
				/>
			))}
		</svg>
	) : null;
}
