"use client";

import { useLocale } from "../../components/useLocale";
import { localPath, translator } from "../../lib/i18n";
import Link from "next/link";

export default function PhysicalMediaError() {
	const locale = useLocale();
	const t = translator(locale);
	return (
		<section className="site-shell site-main">
			<h1 className="signature mb-4 text-4xl font-bold">
				{t(
					"The collection is unavailable.",
					"Plaadikogu pole praegu saadaval."
				)}
			</h1>
			<p>
				{t(
					"The published catalogue could not be loaded.",
					"Avaliku kataloogi laadimine ebaõnnestus."
				)}
			</p>
			<div className="mt-5 flex flex-wrap items-center gap-5">
				<button
					className="focus-ring rounded border border-zinc-600 px-4 py-2 text-white"
					type="button"
					onClick={() => window.location.reload()}
				>
					{t("Try again", "Proovi uuesti")}
				</button>
				<Link
					href={localPath("/", locale)}
					className="focus-ring underline"
				>
					{t("Back to home", "Tagasi avalehele")}
				</Link>
			</div>
		</section>
	);
}
