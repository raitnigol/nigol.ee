import { type ReactNode } from "react";
import { CollectionLayout } from "./CollectionLayout";

export default function Layout({ children }: { children: ReactNode }) {
	return <CollectionLayout locale="en">{children}</CollectionLayout>;
}
