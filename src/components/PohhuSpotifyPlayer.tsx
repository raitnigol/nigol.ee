"use client";
import { useLocale } from "./useLocale";
import { translator } from "../lib/i18n";

import { useId, useState } from "react";
import { FormattedText } from "./FormattedText";

interface PohhuSpotifyPlayerProps {
	url: string;
	compact?: boolean;
	title: string;
}

export function PohhuSpotifyPlayer({
	url,
	compact = false,
	title
}: PohhuSpotifyPlayerProps) {
	const locale = useLocale();
	const t = translator(locale);
	const [expanded, setExpanded] = useState(false);
	const panelId = useId();
	const resource = new URL(url).pathname;

	return (
		<div className="pohhu-spotify-player">
			{!compact && (
				<p className="pohhu-spotify-player__title">
					<FormattedText text={title} />
				</p>
			)}
			<div className="pohhu-spotify-player__actions">
				<button
					type="button"
					className="pohhu-spotify-player__toggle focus-ring"
					aria-controls={panelId}
					aria-expanded={expanded}
					aria-label={
						compact && !expanded
							? t("Listen to " + title, "Kuula „" + title + "“")
							: undefined
					}
					onClick={() => setExpanded(open => !open)}
				>
					{expanded
						? t("Close player", "Sulge mängija")
						: compact
						? t("Listen", "Kuula")
						: t("Load player", "Laadi mängija")}
				</button>
				<a
					className="pohhu-spotify-player__link focus-ring"
					href={url}
					target="_blank"
					rel="noopener noreferrer"
				>
					{t("Open on Spotify", "Ava Spotifys")}
				</a>
			</div>
			<div
				id={panelId}
				className="pohhu-spotify-player__panel"
				hidden={!expanded}
			>
				{expanded && (
					<iframe
						className="pohhu-spotify-player__frame"
						title={title + t(" on Spotify", " Spotifys")}
						src={`https://open.spotify.com/embed${resource}?utm_source=generator&theme=0`}
						width="100%"
						allowFullScreen
						height={compact ? 152 : 352}
						allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
					/>
				)}
			</div>
		</div>
	);
}
