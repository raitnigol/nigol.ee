import { basename, join } from "node:path";
import sharp from "sharp";
import hero from "../../../data/generated/musicHero.json";
import { CardLayout, shareCard } from "../../lib/shareCard";

import { type Locale, translator } from "../../lib/i18n";

export async function renderCard(locale: Locale) {
	const t = translator(locale);
	const photo = hero.webp[hero.webp.length - 1];
	// Limit file tracing to the photo variants so the card never bundles Plinth.
	const image = await sharp(
		join(process.cwd(), "public/images/pohhu/opening", basename(photo.src))
	)
		.jpeg({ quality: 92 })
		.toBuffer();
	const lilac = "#b89bff";
	return shareCard(
		<CardLayout accent={lilac}>
			<div
				style={{
					display: "flex",
					marginTop: 104,
					color: lilac,
					fontSize: 116,
					fontWeight: 800,
					letterSpacing: -4.7,
					lineHeight: 1.04
				}}
			>
				$.pohhu¥
			</div>
			<div
				style={{
					display: "flex",
					fontSize: 44,
					letterSpacing: -1.6,
					marginTop: 8,
					transform: "skewX(-11deg)"
				}}
			>
				{t("will take over the world", "vallutab maailma")}
			</div>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					fontSize: 30,
					marginTop: "auto",
					color: "#ddd5ef"
				}}
			>
				<div
					style={{
						background: lilac,
						width: 42,
						height: 5,
						marginRight: 16
					}}
				/>
				{t("Tartu, Estonia", "Tartu, Eesti")}
			</div>
			<div
				style={{
					position: "absolute",
					display: "flex",
					left: 640,
					top: 69,
					width: 516,
					height: 485,
					background: lilac,
					transform: "rotate(4deg)"
				}}
			/>
			{/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse embeds the photograph at build time. */}
			<img
				width={540}
				height={490}
				style={{
					position: "absolute",
					left: 618,
					top: 72,
					objectFit: "cover",
					transform: "rotate(-4deg)",
					border: "9px solid #f3efe9"
				}}
				src={`data:image/jpeg;base64,${image.toString("base64")}`}
				alt=""
			/>
		</CardLayout>
	);
}
