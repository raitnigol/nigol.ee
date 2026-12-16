import { CardLayout, shareCard } from "../../lib/shareCard";
import { firstPost } from "../../data/writing";
export const dynamic = "force-static";
export async function GET() {
	return shareCard(
		<CardLayout accent="#ffa6b7">
			<div
				style={{
					display: "flex",
					fontSize: 35,
					marginTop: 80,
					color: "#ffa6b7"
				}}
			>
				$ cat blog/building-nigol-ee.txt
			</div>
			<div
				style={{
					display: "flex",
					fontWeight: 800,
					fontSize: 90,
					lineHeight: 1.06,
					letterSpacing: -3.3,
					marginTop: 35,
					maxWidth: 1010
				}}
			>
				{firstPost.title}
			</div>
			<div
				style={{
					display: "flex",
					fontSize: 34,
					marginTop: 40,
					color: "#ceced2"
				}}
			>
				Rait Nigol
			</div>
		</CardLayout>
	);
}
