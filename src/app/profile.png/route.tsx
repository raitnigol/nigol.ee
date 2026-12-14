import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const dynamic = "force-static";

const blue = "#72b2ff";
const ink = "#0a1c41";

// A static version of the homepage sleeve. No live artwork, embeds or remote fonts.
function Sleeve() {
	return (
		<div
			style={{
				position: "absolute",
				display: "flex",
				top: 145,
				left: 736,
				width: 520,
				height: 340
			}}
		>
			<svg width="520" height="340" viewBox="0 0 520 340">
				<defs>
					<linearGradient
						id="disc"
						x1="0%"
						y1="0%"
						x2="95%"
						y2="100%"
					>
						<stop offset="0%" stopColor="#0d0e11" />
						<stop offset="23%" stopColor="#626470" />
						<stop offset="43%" stopColor="#0b0b0d" />
						<stop offset="64%" stopColor="#14151b" />
						<stop offset="85%" stopColor="#616470" />
						<stop offset="100%" stopColor="#050506" />
					</linearGradient>
					<linearGradient
						id="sleeve"
						x1="0%"
						y1="0%"
						x2="80%"
						y2="100%"
					>
						<stop offset="0%" stopColor="#b3e1ff" />
						<stop offset="50%" stopColor="#78adff" />
						<stop offset="100%" stopColor="#4c7dea" />
					</linearGradient>
					<clipPath id="crop">
						<rect width="340" height="340" />
					</clipPath>
				</defs>
				<circle
					cx="360"
					cy="170"
					r="167"
					fill="url(#disc)"
					stroke="#54545c"
					strokeWidth="2"
				/>
				{Array.from({ length: 42 }, (_, i) => (
					<circle
						key={i}
						cx="360"
						cy="170"
						r={60 + i * 2.5}
						fill="none"
						stroke={i % 9 === 0 ? "#60616a" : "#030408"}
						strokeWidth={1.3}
					/>
				))}
				<circle
					cx="360"
					cy="170"
					r="54"
					fill="#4466c4"
					stroke="#adc2f6"
					strokeWidth="2"
				/>
				<circle cx="360" cy="170" r="40" fill="#a5c3ff" />
				<circle cx="360" cy="170" r="6" fill={ink} />
				<rect width="340" height="340" fill="url(#sleeve)" />
				<circle cx="302" cy="39" r="10" fill={ink} />
				<g clipPath="url(#crop)">
					{Array.from({ length: 30 }, (_, i) => (
						<ellipse
							key={i}
							cx="63"
							cy="452"
							rx={38 + i * 10}
							ry={62 + i * 9}
							transform="rotate(32 63 452)"
							fill="none"
							stroke={ink}
							strokeWidth="4"
						/>
					))}
				</g>
			</svg>
			<div
				style={{
					position: "absolute",
					top: 6,
					left: 21,
					fontSize: 78,
					fontWeight: 800,
					letterSpacing: -3,
					color: ink
				}}
			>
				Plinth
			</div>
		</div>
	);
}

export async function GET() {
	const font = (weight: number) =>
		readFile(
			join(
				process.cwd(),
				"node_modules/@fontsource/outfit/files/outfit-latin-" +
					weight +
					"-normal.woff"
			)
		);
	const [regular, bold] = await Promise.all([font(500), font(800)]);
	return new ImageResponse(
		(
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
				<div
					style={{
						display: "flex",
						fontSize: 42,
						fontWeight: 800,
						letterSpacing: -1.5
					}}
				>
					nigol<span style={{ color: blue }}>.ee</span>
				</div>
				<div
					style={{
						display: "flex",
						marginTop: 105,
						fontSize: 26,
						letterSpacing: 1,
						color: "#a9a9b5"
					}}
				>
					<span style={{ color: blue, marginRight: 12 }}>~ $</span>{" "}
					whoami
				</div>
				<div
					style={{
						display: "flex",
						fontSize: 126,
						fontWeight: 800,
						letterSpacing: -5,
						lineHeight: 1.15
					}}
				>
					Rait Nigol
					<div
						style={{
							marginLeft: 14,
							marginTop: 112,
							width: 56,
							height: 11,
							background: blue
						}}
					/>
				</div>
				<div
					style={{ fontSize: 42, marginTop: 32, letterSpacing: -1.3 }}
				>
					CISO &amp; System Administrator
				</div>
				<div style={{ fontSize: 34, color: blue, letterSpacing: -0.8 }}>
					Estonian Internet Foundation
				</div>
				<Sleeve />
			</div>
		),
		{
			width: 1200,
			height: 630,
			fonts: [
				{ name: "Outfit", data: regular, weight: 500 },
				{ name: "Outfit", data: bold, weight: 800 }
			]
		}
	);
}
