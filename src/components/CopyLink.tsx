"use client";

import { useEffect, useState } from "react";

export function CopyLink({
	href,
	label,
	className
}: {
	href: string;
	label: string;
	className: string;
}) {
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
				type="button"
				onClick={async () => {
					const url = new URL(href, location.origin).href;
					try {
						await navigator.clipboard.writeText(url);
						setStatus("copied");
					} catch {
						setStatus(url);
					}
				}}
			>
				<span aria-live="polite">
					{status === "copied" ? "Link copied" : label}
				</span>
			</button>
			{status && status !== "copied" && (
				<input
					aria-label="Copy link manually"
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
