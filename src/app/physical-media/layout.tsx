import { headers } from "next/headers";
import type { ReactNode } from "react";
import { ShelfPreview } from "../../components/collection/ShelfPreview";

export default async function CollectionLayout({
	children
}: {
	children: ReactNode;
}) {
	const nonce = (await headers()).get("x-nonce") ?? undefined;
	return (
		<>
			<ShelfPreview nonce={nonce} />
			{children}
		</>
	);
}
