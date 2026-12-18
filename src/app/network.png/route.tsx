import { CardLayout, shareCard } from "../../lib/shareCard";
import { RouteDrawing } from "../network/RouteDrawing";
export const dynamic = "force-static";
const blue = "#8ac8ff";
export async function GET() {
	return shareCard(
		<CardLayout accent={blue}>
			<div
				style={{
					display: "flex",
					fontSize: 30,
					marginTop: 88,
					color: "#77e7c7"
				}}
			>
				From DNS to the record shelf
			</div>
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					fontSize: 110,
					fontWeight: 800,
					letterSpacing: -5,
					lineHeight: 1.04,
					marginTop: 22
				}}
			>
				<span>One visit to</span>
				<span style={{ color: blue }}>nigol.ee</span>
			</div>
			<div
				style={{
					display: "flex",
					position: "absolute",
					right: 20,
					top: 142,
					width: 566,
					height: 312
				}}
			>
				<RouteDrawing index={1} />
			</div>
			<div
				style={{
					display: "flex",
					position: "absolute",
					bottom: 52,
					left: 64,
					fontSize: 26,
					color: "#c4c4cf"
				}}
			>
				Rait Nigol
			</div>
		</CardLayout>
	);
}
