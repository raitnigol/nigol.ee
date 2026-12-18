"use client";
import { translator } from "../../lib/i18n";
import { useLocale } from "../useLocale";

import { ListeningRoom } from "./ListeningRoom";
import type { RoomState } from "./collectionPosition";
import { useState } from "react";
import { useInView } from "react-intersection-observer";
import type { ShelfRecord } from "../../lib/shelfRecord";

export function LazyListeningRoom({
	records,
	state,
	onChange
}: {
	records: ShelfRecord[];
	state?: RoomState;
	onChange: (value: RoomState) => void;
}) {
	const locale = useLocale();
	const t = translator(locale);
	const { ref, inView } = useInView({
		rootMargin: "320px 0px",
		triggerOnce: true,
		fallbackInView: true
	});
	const [requested, setRequested] = useState(false);

	return (
		<section
			ref={ref}
			id="listening"
			className="rr-section"
			aria-labelledby="rr-listening-title"
		>
			<h2 id="rr-listening-title" className="rr-heading">
				{t("Listening room", "Kuulamistuba")}
			</h2>
			<div className="rr-listening-content">
				{inView || requested || state ? (
					<ListeningRoom
						records={records}
						state={state}
						onChange={onChange}
					/>
				) : (
					<button
						type="button"
						className="rr-button"
						onClick={() => setRequested(true)}
					>
						{t("Load listening room", "Ava kuulamistuba")}
					</button>
				)}
			</div>
		</section>
	);
}
