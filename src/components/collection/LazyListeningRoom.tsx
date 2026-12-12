"use client";

import { ListeningRoom } from "./ListeningRoom";
import type { RoomState } from "./collectionPosition";
import { useState } from "react";
import { useInView } from "react-intersection-observer";
import type { PublishedRecord } from "../../lib/publishedRecord";

export function LazyListeningRoom({
	records,
	state,
	onChange
}: {
	records: PublishedRecord[];
	state?: RoomState;
	onChange: (value: RoomState) => void;
}) {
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
				Listening room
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
						Load listening room
					</button>
				)}
			</div>
		</section>
	);
}
