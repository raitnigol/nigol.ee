import type { Locale } from "../../lib/i18n";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { ShelfPreview } from "../../components/collection/ShelfPreview";

export async function CollectionLayout({
	children,
	locale
}: {
	children: ReactNode;
	locale: Locale;
}) {
	const nonce = (await headers()).get("x-nonce") ?? undefined;
	return (
		<>
			<ShelfPreview nonce={nonce} locale={locale} />
			{children}
		</>
	);
}
