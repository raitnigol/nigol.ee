"use client";

import { useLocale } from "../../components/useLocale";
import { localPath, translator } from "../../lib/i18n";
import Link from "next/link";

export default function CollectionLoading() {
	const locale = useLocale();
	const t = translator(locale);
	return (
		<div id="collection-loading" role="status">
			<p className="site-shell site-main text-xl font-medium text-zinc-300 md:text-2xl lg:text-3xl">
				{t("Loading the collection…", "Laadin plaadikogu…")}
				<noscript>
					{" "}
					<Link
						prefetch={false}
						className="underline"
						href={localPath("/records", locale)}
					>
						{t(
							"Browse the full record index without JavaScript",
							"Vaata kõiki plaate ilma JavaScriptita"
						)}
					</Link>
				</noscript>
			</p>
		</div>
	);
}
