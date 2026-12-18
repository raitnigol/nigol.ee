import { publicShelves } from "../../../../../lib/handpicked";
import { getPublishedCollection } from "../../../../../lib/publishedCollection";
import { recordCover } from "../../../../../lib/recordCover";
import { CardLayout, shareCard } from "../../../../../lib/shareCard";

import { type Locale, translator } from "../../../../../lib/i18n";
const accent = "#77e7c7";

export async function renderCard(
	locale: Locale,
	{ params }: { params: Promise<{ slug: string }> }
) {
	const { slug } = await params;
	const shelf = publicShelves(await getPublishedCollection(), locale).find(
		s => s.slug === slug
	);
	if (!shelf)
		return new Response(null, {
			status: 404,
			headers: { "Cache-Control": "private, no-store" }
		});
	const covers = await Promise.all(
		shelf.records.slice(0, 3).map(r => recordCover(r.image))
	);
	const size = covers.length === 1 ? 444 : 372;
	const response = await shareCard(
		<CardLayout accent={accent}>
			<div
				style={{
					display: "flex",
					color: accent,
					fontSize: 31,
					marginTop: 85
				}}
			>
				{translator(locale)(
					"Handpicked shelves",
					"Valik plaadiriiulilt"
				)}
			</div>
			<div
				style={{
					display: "flex",
					width: 487,
					fontSize: 88,
					letterSpacing: -4,
					fontWeight: 800,
					lineHeight: 1.04,
					marginTop: 15
				}}
			>
				{shelf.name}
			</div>
			<div
				style={{
					display: "flex",
					position: "absolute",
					bottom: 61,
					left: 64,
					fontSize: 30,
					color: "#d9d9e0"
				}}
			>
				{shelf.count} · Rait Nigol
			</div>
			{covers.map((cover, i) => {
				const back = covers.length - i - 1;
				return (
					<div
						key={i}
						style={{
							position: "absolute",
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							right: covers.length === 1 ? 80 : 65 + back * 80,
							top:
								(630 - size) / 2 +
								(back - (covers.length - 1) / 2) * 54,
							width: size,
							height: size,
							background: "#212124",
							borderRadius: 6,
							transform:
								"rotate(" +
								((covers.length - 1) / 2 - back) * 8 +
								"deg)",
							boxShadow: "0 6px 26px #000000bb"
						}}
					>
						{cover ? (
							// eslint-disable-next-line @next/next/no-img-element -- ImageResponse uses embedded covers.
							<img
								alt=""
								src={cover}
								width={size}
								height={size}
								style={{ borderRadius: 6 }}
							/>
						) : (
							<svg
								width={size}
								height={size}
								viewBox="0 0 400 400"
							>
								<circle
									cx="200"
									cy="200"
									r="185"
									fill="#080809"
								/>
								{[94, 114, 134, 154, 174].map(r => (
									<circle
										key={r}
										cx="200"
										cy="200"
										r={r}
										fill="none"
										stroke="#313136"
										strokeWidth="2"
									/>
								))}
								<circle
									cx="200"
									cy="200"
									r="67"
									fill={i % 2 ? "#c4b5fd" : accent}
								/>
								<circle
									cx="200"
									cy="200"
									r="11"
									fill="#080809"
								/>
							</svg>
						)}
					</div>
				);
			})}
		</CardLayout>
	);
	response.headers.set("Cache-Control", "private, no-store");
	return response;
}
