import { useLocale } from "../useLocale";
import { translator } from "../../lib/i18n";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { ArtView } from "../../data/digitalArt";
import { hexColour, sourcePixel } from "../../lib/artwork";

interface PickerProps {
	image: RefObject<HTMLImageElement | null>;
	view: ArtView;
	copy: (colour: string) => void;
	close: () => void;
}

function clamp(value: number) {
	return Math.min(1, Math.max(0, value));
}

export function ArtColourPicker({ image, view, copy, close }: PickerProps) {
	const locale = useLocale();
	const t = translator(locale);
	const target = useRef<HTMLButtonElement>(null);
	const context = useRef<CanvasRenderingContext2D | null>(null);
	const [sample, setSample] = useState<{
		x: number;
		y: number;
		colour: string;
	}>();

	// Only read one original pixel, even for large sources and magnified views.
	function read(x: number, y: number) {
		const source = image.current;
		if (!source?.naturalWidth) return;
		if (!context.current) {
			const canvas = document.createElement("canvas");
			canvas.width = canvas.height = 1;
			context.current = canvas.getContext("2d", {
				willReadFrequently: true
			});
		}
		const ctx = context.current;
		if (!ctx) return;
		const px = sourcePixel(view.left + x * view.size, source.naturalWidth);
		const py = sourcePixel(view.top + y * view.size, source.naturalHeight);
		ctx.clearRect(0, 0, 1, 1);
		ctx.drawImage(source, px, py, 1, 1, 0, 0, 1, 1);
		const colour = hexColour(ctx.getImageData(0, 0, 1, 1).data);
		setSample({ x, y, colour });
		return colour;
	}

	function atPointer(clientX: number, clientY: number) {
		const bounds = target.current!.getBoundingClientRect();
		return read(
			clamp((clientX - bounds.left) / bounds.width),
			clamp((clientY - bounds.top) / bounds.height)
		);
	}

	useEffect(() => {
		target.current?.focus({ preventScroll: true });
	}, []);

	return (
		<button
			type="button"
			className="art-picker"
			ref={target}
			aria-label={t(
				"Pick a colour. Move with the arrow keys, press Enter to copy, Escape to finish.",
				"Vali värv. Liigu nooleklahvidega, kopeerimiseks vajuta Enter ja lõpetamiseks Esc."
			)}
			onFocus={() => {
				if (!sample) read(0.5, 0.5);
			}}
			onPointerMove={event => atPointer(event.clientX, event.clientY)}
			onClick={event => {
				const colour =
					event.detail === 0
						? sample?.colour
						: atPointer(event.clientX, event.clientY);
				if (colour) copy(colour);
			}}
			onKeyDown={event => {
				if (event.key === "Escape") return close();
				const source = image.current;
				if (!source || !sample || !event.key.startsWith("Arrow"))
					return;
				event.preventDefault();
				const dx =
					Number(event.key === "ArrowRight") -
					Number(event.key === "ArrowLeft");
				const dy =
					Number(event.key === "ArrowDown") -
					Number(event.key === "ArrowUp");
				const step = (event.shiftKey ? 10 : 1) / view.size;
				read(
					clamp(sample.x + (dx * step) / source.naturalWidth),
					clamp(sample.y + (dy * step) / source.naturalHeight)
				);
			}}
		>
			{sample && (
				<>
					<span
						className="art-picker__cursor"
						style={{
							left: sample.x * 100 + "%",
							top: sample.y * 100 + "%"
						}}
					/>
					<span
						className="art-picker__sample"
						data-mouse={t("Click to copy", "Klõpsa ja kopeeri")}
						data-touch={t("Tap to copy", "Puuduta ja kopeeri")}
						style={{
							left: `clamp(7.5rem, ${
								sample.x * 100
							}%, 100% - 7.5rem)`,
							top: sample.y * 100 + "%",
							transform:
								sample.y < 0.35
									? "translate(-50%, 2rem)"
									: "translate(-50%, calc(-100% - 2rem))"
						}}
					>
						<span style={{ background: sample.colour }} />
						{sample.colour}
					</span>
				</>
			)}
		</button>
	);
}
