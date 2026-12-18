import { join } from "node:path";
import sharp from "sharp";
import { translator, type Locale } from "../../lib/i18n";
import { shareCard, CardLayout } from "../../lib/shareCard";
import { visibleEdition, type Edition } from "../../lib/yearbook";
import { coverFor, rangeLabel } from "./edition";

// An edition's cover can use registered gallery art. Never embed a record
// title, catalogue photo, editor field or a URL supplied by a visitor.
export async function renderYearbookCard(book: Edition, locale: Locale) {
	if (!visibleEdition(book, process.env))
		return new Response(null, {
			status: 404,
			headers: { "Cache-Control": "no-store" }
		});
	const art = coverFor(book, locale);
	const pink = "#ffacdc";
	const t = translator(locale);
	const image =
		art &&
		(await sharp(join(process.cwd(), "src/assets/art", art.fileName))
			.resize(480, 480)
			.png()
			.toBuffer());
	const response = await shareCard(
		<CardLayout accent={pink}>
			<div
				style={{
					display: "flex",
					color: pink,
					fontSize: 46,
					marginTop: 84,
					fontWeight: 800
				}}
			>
				{t("Yearbook", "Aastaraamat")}
			</div>
			<div
				style={{
					display: "flex",
					fontSize: 176,
					fontWeight: 800,
					letterSpacing: -10,
					lineHeight: 1
				}}
			>
				{String(book.year)}
				<span style={{ color: pink }}>_</span>
			</div>
			<div
				style={{
					display: "flex",
					fontSize: 36,
					marginTop: 52,
					color: "#d1d1d8"
				}}
			>
				{rangeLabel(book, locale)}
			</div>
			{image && (
				<div
					style={{
						display: "flex",
						position: "absolute",
						top: 79,
						right: 48,
						width: 565,
						height: 470,
						alignItems: "center"
					}}
				>
					<svg
						width={442}
						height={442}
						viewBox="0 0 442 442"
						style={{ position: "absolute", right: 0, top: 14 }}
					>
						<defs>
							<linearGradient
								id="record"
								x1="0%"
								y1="0%"
								x2="95%"
								y2="100%"
							>
								<stop offset="0%" stopColor="#16161a" />
								<stop offset="45%" stopColor="#08080a" />
								<stop offset="65%" stopColor="#44444c" />
								<stop offset="85%" stopColor="#151518" />
							</linearGradient>
						</defs>
						<circle
							cx="221"
							cy="221"
							r="220"
							stroke="#575760"
							fill="url(#record)"
						/>
						{Array.from({ length: 42 }, (_, i) => (
							<circle
								cx="221"
								cy="221"
								key={i}
								r={213 - 3 * i}
								fill="none"
								stroke="#000"
								strokeWidth={i % 10 === 0 ? 2 : 0.9}
							/>
						))}
						<circle cx="221" cy="221" r="80" fill={pink} />
					</svg>
					{/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse uses embedded, local image bytes. */}
					<img
						width={450}
						height={450}
						alt=""
						src={
							"data:image/png;base64," + image.toString("base64")
						}
						style={{
							width: 450,
							height: 450,
							position: "absolute",
							left: 0,
							top: 10
						}}
					/>
				</div>
			)}
		</CardLayout>
	);
	response.headers.set("Cache-Control", "private, no-store");
	if (book.status === "draft")
		response.headers.set("X-Robots-Tag", "noindex, nofollow");
	return response;
}
