import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { ReactElement, ReactNode } from "react";

// Only local fonts and assets are used. Next pre-renders the cards during the build.
export async function shareCard(content: ReactElement) {
	const font = (weight: 500 | 800) =>
		readFile(
			join(
				process.cwd(),
				"node_modules/@fontsource/outfit/files",
				`outfit-latin-${weight}-normal.woff`
			)
		);
	const [regular, bold] = await Promise.all([font(500), font(800)]);
	return new ImageResponse(content, {
		width: 1200,
		height: 630,
		fonts: [
			{ name: "Outfit", data: regular, weight: 500 },
			{ name: "Outfit", data: bold, weight: 800 }
		]
	});
}

export function CardLayout({
	accent,
	children
}: {
	accent: string;
	children: ReactNode;
}) {
	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				alignItems: "flex-start",
				width: "100%",
				height: "100%",
				padding: "50px 64px",
				background: "#050506",
				color: "#fff",
				fontFamily: "Outfit",
				fontWeight: 500
			}}
		>
			<Wordmark accent={accent} />
			{children}
		</div>
	);
}

function Wordmark({ accent }: { accent: string }) {
	return (
		<div
			style={{
				display: "flex",
				fontSize: 42,
				fontWeight: 800,
				letterSpacing: -1.5
			}}
		>
			nigol<span style={{ color: accent }}>.ee</span>
		</div>
	);
}
