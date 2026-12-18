import { CardLayout, shareCard } from "./shareCard";

const blue = "#72b2ff";

function ServerStack() {
	return (
		<svg
			width="502"
			height="510"
			viewBox="0 0 502 510"
			style={{ position: "absolute", right: 20, top: 60 }}
		>
			<defs>
				<linearGradient id="top" x1="0%" y1="0%" x2="95%" y2="40%">
					<stop offset="0%" stopColor="#c1e7ff" />
					<stop offset="100%" stopColor="#68a1ff" />
				</linearGradient>
				<linearGradient id="side" x1="0%" y1="0%" x2="80%" y2="100%">
					<stop offset="0%" stopColor="#3373da" />
					<stop offset="100%" stopColor="#173470" />
				</linearGradient>
				<linearGradient id="face" x1="0%" y1="0%" x2="100%" y2="0%">
					<stop offset="0%" stopColor="#3964a6" />
					<stop offset="100%" stopColor="#93c9ff" />
				</linearGradient>
			</defs>
			{[2, 1, 0].map(layer => (
				<g
					key={layer}
					transform={`translate(22 ${30 + 92 * layer})`}
					strokeLinejoin="round"
				>
					<path
						d="M4 98 175 4 448 81 277 175Z"
						stroke="#abd7ff"
						strokeWidth="2"
						fill="url(#top)"
					/>
					<path
						d="M277 175 448 81V148L277 242Z"
						fill="url(#side)"
						stroke="#5186d5"
						strokeWidth="2"
					/>
					<path
						d="M4 98 277 175V242L4 165Z"
						fill="url(#face)"
						stroke="#95c7ff"
						strokeWidth="2"
					/>
					<g transform="translate(14 109) skewY(15.75)">
						<rect
							x="0"
							y="0"
							width="252"
							height="50"
							rx="4"
							fill="#09162b"
						/>
						{[0, 1, 2, 3].map(drive => (
							<g
								key={drive}
								transform={`translate(${6 + drive * 48} 5)`}
							>
								<rect
									width="44"
									height="40"
									rx="2"
									fill="#233f69"
								/>
								<rect
									x="4"
									y="5"
									width="35"
									height="20"
									rx="2"
									fill="#060e1a"
								/>
								{[0, 1, 2, 3, 4, 5].map(i => (
									<path
										key={i}
										d={`M${9 + i * 5} 8v14`}
										stroke="#40648f"
										strokeWidth="2"
									/>
								))}
								<rect
									x="6"
									y="31"
									width="12"
									height="3"
									rx="1"
									fill={
										(drive + layer) % 3 === 0
											? "#95bdf9"
											: "#60ffd4"
									}
								/>
							</g>
						))}
						<circle
							cx="224"
							cy="25"
							r="13"
							stroke="#598ed2"
							strokeWidth="2"
							fill="none"
						/>
						<circle cx="224" cy="25" r="6" fill="#87f6d5" />
					</g>
					{Array.from({ length: 13 }, (_, i) => (
						<path
							key={i}
							d={`M${297 + i * 7} ${179 - i * 3.85}v36`}
							stroke="#112651"
							strokeWidth="3"
						/>
					))}
					{Array.from({ length: 10 }, (_, i) => (
						<path
							key={i}
							d={`M${159 + i * 9} ${42 + i * 2.55}l-62 34`}
							stroke="#4177cb"
							strokeWidth="3"
						/>
					))}
				</g>
			))}
		</svg>
	);
}

export async function profileCard(estonian = false) {
	return shareCard(
		<CardLayout accent={blue}>
			<div
				style={{
					display: "flex",
					marginTop: 105,
					fontSize: 26,
					letterSpacing: 1,
					color: "#a9a9b5"
				}}
			>
				<span style={{ color: blue, marginRight: 12 }}>~ $</span> whoami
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
				style={{
					fontSize: estonian ? 34 : 42,
					marginTop: 32,
					letterSpacing: -1.3
				}}
			>
				{estonian
					? "Infoturbejuht ja süsteemiadministraator"
					: "CISO & System Administrator"}
			</div>
			<div style={{ fontSize: 34, color: blue, letterSpacing: -0.8 }}>
				{estonian
					? "Eesti Interneti Sihtasutus"
					: "Estonian Internet Foundation"}
			</div>
			<ServerStack />
		</CardLayout>
	);
}
