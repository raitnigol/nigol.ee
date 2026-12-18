"use client";

import { ClockIcon } from "@heroicons/react/20/solid";
import { useEffect, useState } from "react";
import { type Locale, translator } from "../lib/i18n";

const timeZone = "Europe/Tallinn";
function clockFormatters(locale: string) {
	return {
		dateFormatter: new Intl.DateTimeFormat(locale, {
			dateStyle: "full",
			timeZone
		}),
		timeFormatter: new Intl.DateTimeFormat(locale, {
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
			hourCycle: "h23",
			timeZone,
			timeZoneName: "short"
		})
	};
}
const formatters = {
	en: clockFormatters("en-US"),
	et: clockFormatters("et-EE")
};

export function Clock({ locale }: { locale: Locale }) {
	const t = translator(locale);
	const { dateFormatter, timeFormatter } = formatters[locale];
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

	if (now === null) return <span>{t("Tallinn time", "Tallinna aeg")}</span>;
	const date = dateFormatter.format(now);
	const time = timeFormatter.format(now);
	return (
		<time dateTime={new Date(now).toISOString()}>
			<span>
				<span className="sr-only">
					{t("Current time in Tallinn, ", "Kohalik aeg Tallinnas, ")}
				</span>
				{date}
			</span>{" "}
			<span>
				<ClockIcon aria-hidden="true" />
				<span className="sr-only">{t("at ", "kell ")}</span>
				{time}
			</span>
		</time>
	);
}
