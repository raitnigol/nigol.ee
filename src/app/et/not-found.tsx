import type { Metadata } from "next";
import { MissingPage } from "../MissingPage";
export const metadata: Metadata = {
	title: { absolute: "404 — Lehte ei leitud · nigol.ee" },
	robots: { index: false, follow: true }
};
export default function NotFound() {
	return <MissingPage locale="et" />;
}
