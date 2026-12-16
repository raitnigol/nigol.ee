"use client";

import { ClockIcon } from "@heroicons/react/20/solid";
import { useEffect, useState } from "react";

const timeZone = "Europe/Tallinn";
const dateFormatter = new Intl.DateTimeFormat("en-US", {
	dateStyle: "full",
	timeZone
});
const timeFormatter = new Intl.DateTimeFormat("en-US", {
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit",
	hourCycle: "h23",
	timeZone,
	timeZoneName: "short"
});

export function Clock() {
	const [now, setNow] = useState<number | null>(null);

	useEffect(() => {
		let timer: number | undefined;
		function sync() {
			window.clearInterval(timer);
			if (document.hidden) return;
			setNow(Date.now());
			timer = window.setInterval(() => setNow(Date.now()), 1000);
		}
		sync();
		document.addEventListener("visibilitychange", sync);
		return () => {
			window.clearInterval(timer);
			document.removeEventListener("visibilitychange", sync);
		};
	}, []);

	if (now === null) return <span>Tallinn time</span>;
	const date = dateFormatter.format(now);
	const time = timeFormatter.format(now);
	return (
		<time dateTime={new Date(now).toISOString()}>
			<span>
				<span className="sr-only">Current time in Tallinn, </span>
				{date}
			</span>{" "}
			<span>
				<ClockIcon aria-hidden="true" />
				<span className="sr-only">at </span>
				{time}
			</span>
		</time>
	);
}
