import { CardLayout, shareCard } from "../../lib/shareCard";
import { firstPost, postFor } from "../../data/writing";
import { type Locale, translator } from "../../lib/i18n";
export async function renderCard(locale: Locale) {
	const t = translator(locale);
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
					fontSize: t("90px", "76px"),
					lineHeight: 1.06,
					letterSpacing: -3.3,
					marginTop: 35,
					maxWidth: 1010
				}}
			>
				{postFor(firstPost, locale).title}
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
