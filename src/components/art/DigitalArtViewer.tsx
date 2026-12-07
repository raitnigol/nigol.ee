"use client";

import dynamic from "next/dynamic";
import {
	createContext,
	useContext,
	useState,
	type ComponentPropsWithoutRef,
	type ReactNode
} from "react";
import type { SlideImage } from "yet-another-react-lightbox";

const DigitalArtLightbox = dynamic(() => import("./DigitalArtLightbox"), {
	ssr: false
});

const OpenArtwork = createContext<((index: number) => void) | null>(null);

export function DigitalArtViewer({
	slides,
	children
}: {
	slides: SlideImage[];
	children: ReactNode;
}) {
	// Null defers the lightbox bundle until the first open. Afterward, -1
	// closes it through the library so its focus restoration can finish.
	const [index, setIndex] = useState<number | null>(null);

	return (
		<OpenArtwork.Provider value={setIndex}>
			{children}
			{index !== null && (
				<DigitalArtLightbox
					open={index >= 0}
					index={Math.max(0, index)}
					slides={slides}
					close={() => setIndex(-1)}
				/>
			)}
		</OpenArtwork.Provider>
	);
}

export function ArtworkLink({
	index,
	children,
	...props
}: ComponentPropsWithoutRef<"a"> & { index: number }) {
	const open = useContext(OpenArtwork);

	return (
		<a
			{...props}
			aria-haspopup="dialog"
			onClick={event => {
				if (
					!open ||
					event.defaultPrevented ||
					event.button !== 0 ||
					event.metaKey ||
					event.ctrlKey ||
					event.shiftKey ||
					event.altKey
				)
					return;
				event.preventDefault();
				open(index);
			}}
		>
			{children}
		</a>
	);
}
