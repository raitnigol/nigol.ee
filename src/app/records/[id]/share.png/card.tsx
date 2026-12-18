import { getPublishedCollection } from "../../../../lib/publishedCollection";
import { formatName, recordValue } from "../../../../lib/recordLabels";
import { findRelease } from "../../../../lib/recordPath";
import { recordCover } from "../../../../lib/recordCover";
import { shareCard } from "../../../../lib/shareCard";

import { type Locale, translator } from "../../../../lib/i18n";

function Disc({ cd, accent }: { cd: boolean; accent: string }) {
	return (
		<svg width="446" height="446" viewBox="0 0 446 446">
			<defs>
				<linearGradient id="metal" x1="0%" y1="0%" x2="95%" y2="100%">
					<stop offset="0%" stopColor={cd ? "#9fb5bb" : "#202025"} />
					<stop offset="30%" stopColor={cd ? "#efffea" : "#101013"} />
					<stop offset="47%" stopColor={cd ? "#aecbd7" : "#303037"} />
					<stop offset="59%" stopColor={cd ? "#ffdbf5" : "#101013"} />
					<stop offset="75%" stopColor={cd ? "#baffea" : "#17171c"} />
					<stop
						offset="100%"
						stopColor={cd ? "#aaa0d7" : "#36363d"}
					/>
				</linearGradient>
			</defs>
			<circle
				cx="223"
				cy="223"
				r="220"
				fill="url(#metal)"
				stroke="#525259"
				strokeWidth="2"
			/>
			{Array.from({ length: cd ? 3 : 40 }, (_, i) => (
				<circle
					key={i}
					cx="223"
					cy="223"
					r={210 - i * 3.1}
					fill="none"
					stroke={cd ? "#73727d" : "#050507"}
					strokeWidth={i % 9 === 0 ? 2 : 0.8}
				/>
			))}
			<circle
				cx="223"
				cy="223"
				r={cd ? 62 : 78}
				fill={accent}
				stroke="#0c0c10"
				strokeWidth="4"
			/>
			<circle
				cx="223"
				cy="223"
				r={cd ? 46 : 68}
				fill="none"
				stroke="#484052"
			/>
			<circle cx="223" cy="223" r={cd ? 30 : 10} fill="#09090b" />
		</svg>
	);
}

export async function renderCard(
	locale: Locale,
	{ params }: { params: Promise<{ id: string }> }
) {
	const r = findRelease(await getPublishedCollection(), (await params).id);
	if (!r) return new Response(null, { status: 404 });
	const cd = r.format === "cd";
	const accent = r.grail
		? "#f7c97c"
		: cd
		? "#71f0c3"
		: r.format === "vinyl"
		? "#c2aaff"
		: "#ffd37a";
	const art = await recordCover(r.image);
	const title =
		r.title.length > 113 ? r.title.slice(0, 110).trim() + "…" : r.title;
	const size =
		title.length > 80
			? 45
			: title.length > 55
			? 53
			: title.length > 34
			? 61
			: title.length > 19
			? 72
			: 86;
	const format =
		(r.mediaCount && r.mediaCount > 1 ? r.mediaCount + " × " : "") +
		formatName(r.format, locale).toUpperCase();
	const number = r.catalogNumber?.split(" / ")[0].slice(0, 27);
	const color =
		r.color && r.color.length <= 16 ? recordValue(r.color, locale) : null;
	const details = [format, r.editionDate ?? r.year, number ?? color]
		.filter(Boolean)
		.join("    /    ");
	const response = await shareCard(
		<div
			style={{
				display: "flex",
				width: "100%",
				height: "100%",
				background: "#08080b",
				color: "white",
				fontFamily: "Outfit",
				flexDirection: "column",
				padding: "48px 56px"
			}}
		>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					fontSize: 42,
					fontWeight: 800,
					letterSpacing: -1.6
				}}
			>
				nigol<span style={{ color: accent }}>.ee</span>
			</div>
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					justifyContent: "center",
					flex: 1,
					width: 566
				}}
			>
				<div
					style={{
						display: "flex",
						fontSize: r.artist.length > 30 ? 28 : 37,
						color: accent,
						fontWeight: 500,
						letterSpacing: -0.8,
						marginBottom: 15
					}}
				>
					{r.artist.slice(0, 68)}
				</div>
				<div
					style={{
						display: "flex",
						fontSize: size,
						letterSpacing: -size * 0.042,
						fontWeight: 800,
						lineHeight: 1.04,
						wordBreak: "break-word"
					}}
				>
					{title}
				</div>
			</div>
			<div
				style={{
					display: "flex",
					borderTop: "1px solid #48484f",
					paddingTop: 20,
					fontSize: 24,
					letterSpacing: 1.1,
					color: "#dfdfe6",
					justifyContent: "space-between"
				}}
			>
				<span>{details}</span>
				<span style={{ color: accent }}>
					{translator(locale)("Media collection", "Plaadikogu")}
				</span>
			</div>
			<div
				style={{
					display: "flex",
					position: "absolute",
					top: 69,
					right: art ? 14 : 71
				}}
			>
				<Disc cd={cd} accent={accent} />
			</div>
			{art && (
				// eslint-disable-next-line @next/next/no-img-element -- ImageResponse takes a pre-sized, embedded cover.
				<img
					alt=""
					src={art}
					width={410}
					height={410}
					style={{
						position: "absolute",
						right: 134,
						top: 87,
						borderRadius: 6,
						boxShadow: "8px 8px 22px #00000088"
					}}
				/>
			)}
		</div>
	);
	response.headers.set("Cache-Control", "private, no-store");
	return response;
}
