// ImageResponse needs native SVG elements throughout the shared drawing.
function drawComputer(rendered: boolean) {
	return (
		<g strokeLinejoin="round">
			<path d="M56 222l65-32 99 37-66 35z" fill="#192d4a" />
			<path d="M56 222v7l98 40v-7z" fill="#47729b" />
			<path d="M154 262v7l66-35v-7z" fill="#25436c" />
			<path d="M101 220l1-37 47 17v35l-13 5-44-17z" fill="#80b7ed" />
			<path d="M102 222l1-20 33 11v27l-44-17z" fill="#5379a9" />
			<path d="M40 60l17-8 173 63v111l-17 8-173-63z" fill="#8fc2f2" />
			<path d="M213 123l17-8v111l-17 8z" fill="#325885" />
			<g transform="translate(40 60) skewY(20)">
				<rect
					width="173"
					height="111"
					rx="4"
					fill="#4a78a7"
					stroke="#90caff"
					strokeWidth="1.5"
				/>
				<rect
					x="7"
					y="6"
					width="159"
					height="98"
					rx="2"
					fill="#050d1c"
				/>
				<path d="M7 21h159" stroke="#324d74" />
				{[0, 1, 2].map(i => (
					<circle
						key={i}
						cx={15 + i * 8}
						cy="14"
						r="2"
						fill={["#fd9fa5", "#ffd684", "#74ecc9"][i]}
					/>
				))}
				<rect
					x="45"
					y="12"
					width="98"
					height="4"
					rx="2"
					fill="#294462"
				/>
				{rendered ? (
					<g>
						<circle cx="27" cy="38" r="7" fill="#81d85f" />
						<path
							d="M41 38h38M21 57h78"
							stroke="#e8f4ff"
							strokeWidth="6"
						/>
						<path
							d="M21 72h121M21 80h105M21 88h50"
							stroke="#7093bf"
							strokeWidth="3"
						/>
					</g>
				) : (
					<path
						d="M26 42l10 9-10 9m18 0h18"
						stroke="#70f1cd"
						fill="none"
						strokeWidth="5"
					/>
				)}
			</g>
		</g>
	);
}

function drawServers() {
	return (
		<g strokeLinejoin="round">
			{[2, 1, 0].map(i => (
				<g key={i} transform={`translate(376 ${80 + i * 40})`}>
					<path
						d="M0 39l75-38 104 33-74 40z"
						fill="#92c8fb"
						stroke="#bce0ff"
					/>
					<path
						d="M0 39v28l105 35V74z"
						fill="#39628f"
						stroke="#6b9cda"
					/>
					<path
						d="M105 74l74-40v28l-74 40z"
						fill="#18375c"
						stroke="#406897"
					/>
					<g transform="translate(7 48) skewY(18)">
						<rect width="91" height="15" rx="2" fill="#071125" />
						{[0, 1, 2].map(j => (
							<circle
								key={j}
								cx={8 + j * 8}
								cy="7"
								r="2.1"
								fill={j === i ? "#78f4c9" : "#456fa7"}
							/>
						))}
						<path d="M61 7h22" stroke="#75a4cb" strokeWidth="3" />
					</g>
					<path
						d="M121 81l38-20M121 86l38-20"
						stroke="#315787"
						strokeWidth="2"
					/>
				</g>
			))}
			<path
				d="M427 114l35-17 44 14-34 18z"
				stroke="#506fa6"
				fill="#74abe9"
			/>
		</g>
	);
}

function drawResolver() {
	return (
		<g transform="translate(463 161)" strokeWidth="3">
			<circle r="88" fill="#102442" stroke="#82beff" />
			<g stroke="#75abde" fill="none">
				<ellipse rx="45" ry="88" />
				<path d="M0-88V88M-88 0H88M-75-45Q0-17 75-45M-75 45Q0 17 75 45" />
			</g>
			<path
				d="M-65 59Q-27-67 77-41"
				fill="none"
				stroke="#7cf2ca"
				strokeDasharray="5 6"
			/>
			<g fill="#7cf2ca">
				<circle cx="-65" cy="59" r="7" />
				<circle cx="77" cy="-41" r="7" />
				<circle cx="-18" cy="-19" r="6" />
			</g>
		</g>
	);
}

function drawAlbum() {
	return (
		<g transform="translate(354 113) skewY(-16)" strokeLinejoin="round">
			<circle
				cx="133"
				cy="81"
				r="78"
				fill="#111321"
				stroke="#9aadd8"
				strokeWidth="2"
			/>
			{[72, 65, 58, 51, 44, 37].map(r => (
				<circle
					key={r}
					cx="133"
					cy="81"
					r={r}
					fill="none"
					stroke="#444b66"
				/>
			))}
			<circle cx="133" cy="81" r="30" fill="#82eace" />
			<circle cx="133" cy="81" r="5" fill="#111321" />
			<path
				d="M0 0h126v162H0z"
				fill="#92c9ff"
				stroke="#bedfff"
				strokeWidth="2"
			/>
			<path d="M0 103l60-58 66 64v53H0z" fill="#305b9a" />
			<circle cx="81" cy="61" r="24" fill="#e1efff" />
			<path d="M0 129l51-36 37 25 38-20v64H0z" fill="#112d5b" />
			<path d="M14 18h52M14 26h31" stroke="#102547" strokeWidth="4" />
		</g>
	);
}
function drawDocument() {
	return (
		<g transform="translate(394 106) skewY(-16)">
			{[2, 1, 0].map(i => (
				<rect
					key={i}
					x={i * 17}
					y={-i * 5}
					width="122"
					height="163"
					rx="5"
					fill={["#13243b", "#386fbd", "#85bdfb"][i]}
					stroke="#98c5f6"
					strokeWidth="2"
				/>
			))}
			<path
				d="M18 29h73M18 42h40M18 76h89M30 90h62M30 103h79M18 117h35M18 141h81"
				stroke="#8abeee"
				strokeWidth="5"
			/>
			<path d="M18 62h68M46 90h27" stroke="#7af6cf" strokeWidth="5" />
		</g>
	);
}

export function RouteDrawing({ index }: { index: number }) {
	return (
		<svg
			width="566"
			height="292"
			viewBox="0 0 600 310"
			fill="none"
			aria-hidden="true"
			focusable="false"
		>
			<defs>
				<pattern
					id="grid"
					width="62"
					height="31"
					patternUnits="userSpaceOnUse"
				>
					<path
						d="M0 0l62 31M0 31L62 0"
						stroke="#6ba6ec"
						strokeOpacity=".14"
						strokeWidth=".8"
					/>
				</pattern>
				<radialGradient id="grid-light">
					<stop stopColor="white" />
					<stop offset="1" stopColor="white" stopOpacity="0" />
				</radialGradient>
				<mask id="grid-fade">
					<ellipse
						cx="300"
						cy="158"
						rx="390"
						ry="235"
						fill="url(#grid-light)"
					/>
				</mask>
			</defs>
			<rect
				width="600"
				height="310"
				fill="url(#grid)"
				mask="url(#grid-fade)"
			/>
			{drawComputer(index >= 3)}
			<path
				d="M222 144l76-38 94 44M222 171l76 38 94-47"
				stroke="#395f7c"
				strokeWidth="2"
			/>
			<g
				stroke="#74edc7"
				strokeWidth="3"
				strokeLinejoin="round"
				strokeLinecap="round"
			>
				<path
					className="network-packet"
					d="M223 144l75-38 94 44"
					strokeDasharray="17 161"
				/>
				<path
					className="network-packet"
					d="M392 162l-94 47-75-38"
					strokeDasharray="17 161"
				/>
				<path d="M354 127l6 8-10 1M260 196l-8-10 11-1" />
			</g>
			{index === 1 && (
				<g transform="translate(300 157)">
					<path
						d="M-12 0v-12a12 12 0 0 1 24 0V0"
						stroke="#77e7c7"
						strokeWidth="6"
					/>
					<rect
						x="-20"
						y="-2"
						width="40"
						height="32"
						fill="#77e7c7"
						rx="5"
					/>
					<path d="M0 9v10" stroke="#0b3027" strokeWidth="5" />
				</g>
			)}
			{index === 0
				? drawResolver()
				: index === 4
				? drawAlbum()
				: index === 3
				? drawDocument()
				: drawServers()}
		</svg>
	);
}
