"use client";

import { useState } from "react";
import { RouteDrawing } from "./RouteDrawing";

const steps = [
	{
		label: "DNS",
		title: "Find the address",
		description:
			"The browser needs an IP address for nigol.ee. A DNS resolver can reuse a cached answer. If it has no useful entries, it can follow referrals from the root to .ee and then ask the name servers for nigol.ee.",
		kind: "Illustrated lookup",
		line: "nigol.ee   →   A or AAAA   →   IP address",
		from: "Browser",
		to: "DNS resolver"
	},
	{
		label: "HTTPS",
		title: "Connect securely",
		description:
			"The browser checks that the server’s certificate is valid for nigol.ee. TLS protects the request. The first reply tells the browser to visit www.nigol.ee, so it resolves that name and establishes a secure connection as needed.",
		kind: "Recorded redirect",
		line: "308   →   https://www.nigol.ee/",
		from: "Browser",
		to: "nigol.ee"
	},
	{
		label: "CDN",
		title: "Get the homepage",
		description:
			"Vercel’s content delivery network had a copy of the homepage ready to send. The HIT below applies to this HTML response. Another visit might reach a different cache or need a fresh response.",
		kind: "Recorded HTML response",
		line: "200 OK   /   x-vercel-cache: HIT",
		from: "Browser",
		to: "Vercel edge"
	},
	{
		label: "Page",
		title: "Draw the profile",
		description:
			"My name and bio are already in the HTML. The browser builds the page, applies styles and draws the text. As JavaScript loads, React connects the controls to their actions. The shelf can still be waiting for its data.",
		kind: "From the HTML",
		line: "<h1>Rait Nigol</h1>",
		from: "Browser",
		to: "Page files"
	},
	{
		label: "Shelf",
		title: "Fill the shelf",
		description:
			"When the shelf is within 400 pixels of the viewport, the page asks for counts and up to four covers. That can happen immediately on a tall screen. The response contains image addresses. The browser fetches the artwork separately.",
		kind: "Recorded JSON response",
		line: "GET /api/collection-preview   →   200 OK",
		from: "Browser",
		to: "Shelf API"
	}
];

export function Walkthrough() {
	const [index, select] = useState(0);
	const step = steps[index];
	return (
		<section className="network-steps" aria-label="Follow a visit">
			<div
				role="group"
				className="network-choices"
				aria-label="Request steps"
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
					<span aria-hidden="true">←</span> Back
				</button>
				<span>
					{index + 1} / {steps.length}
				</span>
				<button
					className="focus-ring"
					type="button"
					onClick={() => select((index + 1) % steps.length)}
				>
					{index === steps.length - 1 ? "Replay" : "Next"}{" "}
					<span aria-hidden="true">
						{index === steps.length - 1 ? "↺" : "→"}
					</span>
				</button>
			</div>
			<details>
				<summary className="focus-ring">Read all five steps</summary>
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
