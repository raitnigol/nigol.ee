export function NekoFace({ asleep = false }: { asleep?: boolean }) {
	return (
		<svg
			width="32"
			height="28"
			viewBox="0 0 32 28"
			aria-hidden="true"
			fill="currentColor"
			shapeRendering="crispEdges"
		>
			<path d="M5 6h2v2h2v2h3V9h8v1h3V8h2V6h2v15h-2v2h-4v1H11v-1H7v-2H5zM1 15h4v1H1zm0 4h4v1H1zm26-4h4v1h-4zm0 4h4v1h-4z" />
			<path
				fill="#ed98b6"
				d="M7 10h1v1h1v1H7zm18 0h-1v1h-1v1h2zm-11 8h4v1h-1v1h-2v-1h-1z"
			/>
			<path
				fill="#131319"
				d={
					asleep
						? "M9 16h4v1H9zm10 0h4v1h-4z"
						: "M10 14h2v4h-2zm10 0h2v4h-2z"
				}
			/>
			{asleep && (
				<path
					fill="#b7a5fe"
					d="M17 1h5v2h-1v1h-1v1h2v1h-5V4h1V3h1V2h-2z"
				/>
			)}
		</svg>
	);
}
