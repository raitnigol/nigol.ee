import { join } from "node:path";
import sharp from "sharp";
import { artCardWork as work } from "../../data/digitalArt";
import { CardLayout, shareCard } from "../../lib/shareCard";

import { type Locale, translator } from "../../lib/i18n";

export async function renderCard(locale: Locale) {
	const t = translator(locale);
	const accent = "#ffa8d8";
	const image = await sharp(
		join(process.cwd(), "src/assets/art", work.fileName)
	)
		.resize(516, 516, { fit: "contain" })
		.png()
		.toBuffer();
	return shareCard(
		<CardLayout accent={accent}>
			<div
				style={{
					display: "flex",
					marginTop: 114,
					fontSize: 110,
					lineHeight: 1.03,
					letterSpacing: -4.5,
					fontWeight: 800
				}}
			>
				{t("Digital art", "Digikunst")}
			</div>
			<div
				style={{
					display: "flex",
					color: accent,
					fontSize: 46,
					letterSpacing: -1.5,
					marginTop: 12
				}}
			>
				Rait Nigol
			</div>
			<div style={{ display: "flex", marginTop: "auto" }}>
				{work.palette?.map(color => (
					<div
						key={color}
						style={{
							display: "flex",
							background: color,
							width: 78,
							height: 40
						}}
					/>
				))}
			</div>
			{/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse embeds the artwork at build time. */}
			<img
				width={516}
				height={516}
				src={`data:image/png;base64,${image.toString("base64")}`}
				style={{ position: "absolute", top: 57, right: 64 }}
				alt=""
			/>
		</CardLayout>
	);
}
