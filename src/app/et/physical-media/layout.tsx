import { type ReactNode } from "react";
import { CollectionLayout } from "../../physical-media/CollectionLayout";

export default function Layout({ children }: { children: ReactNode }) {
	return <CollectionLayout locale="et">{children}</CollectionLayout>;
}
