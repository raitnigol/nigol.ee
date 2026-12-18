"use client";

import { useState } from "react";
import { translator, type Locale } from "../../lib/i18n";
import { RouteDrawing } from "./RouteDrawing";

function stepsFor(t: ReturnType<typeof translator>) {
	return [
		{
			label: "DNS",
			title: t("Find the address", "Leia IP-aadress"),
			description: t(
				"The browser needs an IP address for nigol.ee. A DNS resolver can reuse a cached answer. If it has no useful entries, it can follow referrals from the root to .ee and then ask the name servers for nigol.ee.",
				"Brauser vajab domeeni nigol.ee IP-aadressi. DNS-i resolver võib vastuse leida vahemälust. Kui teavet napib, juhatab juurnimeserver ta .ee nimeserverite juurde. Need omakorda juhatavad ta domeeni nigol.ee nimeserveriteni."
			),
			kind: t("Illustrated lookup", "DNS-päringu näide"),
			line: t(
				"nigol.ee   →   A or AAAA   →   IP address",
				"nigol.ee   →   A või AAAA   →   IP-aadress"
			),
			from: t("Browser", "Brauser"),
			to: t("DNS resolver", "DNS-i resolver")
		},
		{
			label: "HTTPS",
			title: t("Connect securely", "Loo turvaline ühendus"),
			description: t(
				"The browser checks that the server’s certificate is valid for nigol.ee. TLS protects the request. The first reply tells the browser to visit www.nigol.ee, so it resolves that name and establishes a secure connection as needed.",
				"Brauser kontrollib, kas serveri sertifikaat kehtib domeeni nigol.ee jaoks. TLS kaitseb päringut. Esimene vastus suunab brauseri aadressile www.nigol.ee. Vajaduse korral otsib brauser ka selle nime IP-aadressi ja loob uue turvalise ühenduse."
			),
			kind: t("Recorded redirect", "Salvestatud ümbersuunamine"),
			line: "308   →   https://www.nigol.ee/",
			from: t("Browser", "Brauser"),
			to: "nigol.ee"
		},
		{
			label: "CDN",
			title: t("Get the homepage", "Küsi avalehte"),
			description: t(
				"Vercel’s content delivery network had a copy of the homepage ready to send. The HIT below applies to this HTML response. Another visit might reach a different cache or need a fresh response.",
				"Verceli sisuedastusvõrgus oli avalehe koopia juba olemas. Allpool olev HIT käib selle konkreetse HTML-vastuse kohta. Järgmisel külastusel võib päring jõuda teise vahemällu või vajada värsket vastust."
			),
			kind: t("Recorded HTML response", "Salvestatud HTML-vastus"),
			line: "200 OK   /   x-vercel-cache: HIT",
			from: t("Browser", "Brauser"),
			to: t("Vercel edge", "Verceli CDN")
		},
		{
			label: t("Page", "Leht"),
			title: t("Draw the profile", "Kuva profiil"),
			description: t(
				"My name and bio are already in the HTML. The browser builds the page, applies styles and draws the text. As JavaScript loads, React connects the controls to their actions. The shelf can still be waiting for its data.",
				"Mu nimi ja tutvustus on HTML-is juba olemas. Brauser paneb lehe kokku, rakendab stiilid ja kuvab teksti. JavaScripti laadimisel seob React nupud vastavate toimingutega. Riiul võib sel ajal veel andmeid oodata."
			),
			kind: t("From the HTML", "Väljavõte HTML-ist"),
			line: "<h1>Rait Nigol</h1>",
			from: t("Browser", "Brauser"),
			to: t("Page files", "Lehe failid")
		},
		{
			label: t("Shelf", "Riiul"),
			title: t("Fill the shelf", "Täida riiul"),
			description: t(
				"When the shelf is within 400 pixels of the viewport, the page asks for counts and up to four covers. That can happen immediately on a tall screen. The response contains image addresses. The browser fetches the artwork separately.",
				"Kui riiul on brauseriakna servast kuni 400 piksli kaugusel või juba nähtaval, küsib leht plaatide arvu ja kuni nelja kaane andmeid. Kõrgel ekraanil võib see juhtuda kohe. Vastus sisaldab piltide aadresse. Pildid laadib brauser eraldi."
			),
			kind: t("Recorded JSON response", "Salvestatud JSON-vastus"),
			line: "GET /api/collection-preview   →   200 OK",
			from: t("Browser", "Brauser"),
			to: t("Shelf API", "Riiuli API")
		}
	];
}

export function Walkthrough({ locale }: { locale: Locale }) {
	const t = translator(locale);
	const steps = stepsFor(t);
	const [index, select] = useState(0);
	const step = steps[index];
	return (
		<section
			className="network-steps"
			aria-label={t("Follow a visit", "Kuidas leht avaneb")}
		>
			<div
				role="group"
				className="network-choices"
				aria-label={t("Request steps", "Päringu etapid")}
			>
				{steps.map((s, i) => (
					<button
						type="button"
						className="focus-ring"
						key={s.label}
						aria-controls="network-scene"
						aria-pressed={i === index}
						onClick={() => select(i)}
					>
						<span>0{i + 1}</span> {s.label}
					</button>
				))}
			</div>
			<div
				id="network-scene"
				className="network-scene"
				aria-live="polite"
				aria-atomic="true"
			>
				<div className="network-copy">
					{/* Stack all five copies in one grid cell to keep the controls
             still as descriptions wrap at different widths. */}
					{steps.map((s, i) => (
						<div key={s.label} aria-hidden={i !== index}>
							<h2>{s.title}</h2>
							<p>{s.description}</p>
							<div className="network-line">
								<span>{s.kind}</span>
								<code>{s.line}</code>
							</div>
						</div>
					))}
				</div>
				<figure>
					<RouteDrawing key={index} index={index} />
					<figcaption>
						<span>{step.from}</span>
						<span>{step.to}</span>
					</figcaption>
				</figure>
			</div>
			<div className="network-pager">
				<button
					className="focus-ring"
					type="button"
					disabled={!index}
					onClick={() => select(index - 1)}
				>
					<span aria-hidden="true">←</span> {t("Back", "Tagasi")}
				</button>
				<span>
					{index + 1} / {steps.length}
				</span>
				<button
					className="focus-ring"
					type="button"
					onClick={() => select((index + 1) % steps.length)}
				>
					{index === steps.length - 1
						? t("Replay", "Algusesse")
						: t("Next", "Edasi")}{" "}
					<span aria-hidden="true">
						{index === steps.length - 1 ? "↺" : "→"}
					</span>
				</button>
			</div>
			<details>
				<summary className="focus-ring">
					{t("Read all five steps", "Loe kõiki viit sammu")}
				</summary>
				<ol>
					{steps.map(s => (
						<li key={s.label}>
							<h3>{s.title}</h3>
							<p>{s.description}</p>
							<code>{s.line}</code>
						</li>
					))}
				</ol>
			</details>
		</section>
	);
}
