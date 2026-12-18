import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

import { type Locale, translator } from "../../lib/i18n";

// Static artwork keeps the preview independent of the current catalogue and Spotify.
export async function renderCard(locale: Locale) {
	const t = translator(locale);
	const font = await readFile(
		join(
			process.cwd(),
			"node_modules/@fontsource/inter/files/inter-latin-800-normal.woff"
		)
	);
	return new ImageResponse(
		(
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					width: "100%",
					height: "100%",
					padding: "70px 74px",
					background: "#0c0b10",
					color: "#faf9fe",
					fontFamily: "Inter",
					fontWeight: 800
				}}
			>
				<div
					style={{
						display: "flex",
						fontSize: 42,
						letterSpacing: -2,
						color: "#b694ff"
					}}
				>
					$.pohhu¥
				</div>
				<div
					style={{
						display: "flex",
						flexDirection: "column",
						marginTop: 84,
						fontSize: 100,
						lineHeight: 1.04,
						letterSpacing: -6
					}}
				>
					<span>{t("CD & Vinyl", "CD-d ja")}</span>
					<span>{t("Collection", "vinüülid")}</span>
				</div>
				<div
					style={{
						display: "flex",
						marginTop: "auto",
						fontSize: 30,
						letterSpacing: -1,
						color: "#d4cedf"
					}}
				>
					Rait Nigol · nigol.ee
				</div>
				<svg
					width="640"
					height="630"
					viewBox="0 0 640 630"
					style={{ position: "absolute", right: 0, top: 0 }}
				>
					<defs>
						<linearGradient
							id="record"
							x1="0%"
							y1="0%"
							x2="95%"
							y2="100%"
						>
							<stop offset="0%" stopColor="#9890ac" />
							<stop offset="30%" stopColor="#15131d" />
							<stop offset="58%" stopColor="#09090b" />
							<stop offset="100%" stopColor="#676276" />
						</linearGradient>
						<linearGradient
							id="disc"
							x1="0%"
							y1="0%"
							x2="100%"
							y2="80%"
						>
							<stop offset="0%" stopColor="#6d647f" />
							<stop offset="24%" stopColor="#dad7ff" />
							<stop offset="46%" stopColor="#9784e0" />
							<stop offset="65%" stopColor="#fff8dd" />
							<stop offset="83%" stopColor="#a5f2fb" />
							<stop offset="100%" stopColor="#7b7193" />
						</linearGradient>
					</defs>
					<circle
						cx="458"
						cy="275"
						r="357"
						fill="url(#record)"
						stroke="#706982"
						strokeWidth="3"
					/>
					{Array.from({ length: 34 }, (_, i) => (
						<circle
							key={i}
							cx="458"
							cy="275"
							r={142 + i * 6}
							stroke={i % 8 === 0 ? "#676174" : "#393542"}
							strokeWidth={i % 8 === 0 ? 2 : 1}
							fill="none"
						/>
					))}
					<circle cx="458" cy="275" r="118" fill="#b694ff" />
					<circle
						cx="458"
						cy="275"
						r="43"
						fill="none"
						stroke="#9971ed"
						strokeWidth="2"
					/>
					<circle cx="458" cy="275" r="10" fill="#0c0b10" />
					<circle
						cx="230"
						cy="503"
						r="167"
						fill="url(#disc)"
						stroke="#e5e0ff"
						strokeWidth="3"
					/>
					<circle
						cx="230"
						cy="503"
						r="157"
						fill="none"
						stroke="#675980"
					/>
					<circle
						cx="230"
						cy="503"
						r="52"
						stroke="white"
						strokeWidth="3"
						fill="#463d5d"
					/>
					<circle
						cx="230"
						cy="503"
						r="42"
						stroke="#aaa2b5"
						strokeWidth="12"
						fill="#15131d"
					/>
					<circle
						cx="230"
						cy="503"
						r="21"
						stroke="#e6e2fc"
						strokeWidth="4"
						fill="#100f15"
					/>
				</svg>
			</div>
		),
		{
			width: 1200,
			height: 630,
			fonts: [{ name: "Inter", data: font, weight: 800, style: "normal" }]
		}
	);
}
