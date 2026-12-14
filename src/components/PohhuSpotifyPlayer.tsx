"use client";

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
						compact && !expanded ? "Listen to " + title : undefined
					}
					onClick={() => setExpanded(open => !open)}
				>
					{expanded
						? "Close player"
						: compact
						? "Listen"
						: "Load player"}
				</button>
				<a
					className="pohhu-spotify-player__link focus-ring"
					href={url}
					target="_blank"
					rel="noopener noreferrer"
				>
					Open on Spotify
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
						title={title + " on Spotify"}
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
