"use client";

import { localPath, translator } from "../lib/i18n";
import { useLocale } from "./useLocale";
import { type ReactNode, useEffect, useState } from "react";

export function CopyLink({
	href,
	label,
	icon,
	className
}: {
	href: string;
	label: string;
	icon?: ReactNode;
	className: string;
}) {
	const locale = useLocale();
	const t = translator(locale);
	const [status, setStatus] = useState("");
	useEffect(() => {
		if (status !== "copied") return;
		const timer = setTimeout(() => setStatus(""), 2000);
		return () => clearTimeout(timer);
	}, [status]);
	return (
		<>
			<button
				className={className}
				data-copied={status === "copied" || undefined}
				type="button"
				onClick={async () => {
					const url = new URL(
						localPath(href, locale),
						location.origin
					).href;
					try {
						await navigator.clipboard.writeText(url);
						setStatus("copied");
					} catch {
						setStatus(url);
					}
				}}
			>
				{icon}
				<span aria-live="polite">
					{status === "copied"
						? t("Link copied", "Link kopeeritud")
						: label}
				</span>
			</button>
			{status && status !== "copied" && (
				<input
					aria-label={t("Copy link manually", "Kopeeri link käsitsi")}
					className="manual-share"
					readOnly
					value={status}
					onFocus={e => e.target.select()}
					ref={input => input?.select()}
				/>
			)}
		</>
	);
}
