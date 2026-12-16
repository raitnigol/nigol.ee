import { CardLayout, shareCard } from "../../lib/shareCard";
import { openingLine } from "../../data/writing";

export const dynamic = "force-static";
export async function GET() {
	return shareCard(
		<CardLayout accent="#ffbed6">
			<div
				style={{
					display: "flex",
					fontSize: 93,
					lineHeight: 1.08,
					letterSpacing: -3.3,
					marginTop: 97,
					maxWidth: 950,
					color: "#ffe1e7"
				}}
			>
				{openingLine}
			</div>
			<div
				style={{
					display: "flex",
					fontSize: 39,
					marginTop: 62,
					color: "#dfc7cd"
				}}
			>
				A poem by Rait Nigol
			</div>
		</CardLayout>
	);
}
