import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "../styles/fonts.scss";
import "../styles/index.scss";
import "../styles/site-modern.css";
import SiteHeader from "../components/Navbar";
import Footer from "../components/Footer";
import { NekoCompanion } from "../components/NekoCompanion";
import { SITE_URL } from "../lib/site";

// Preload only Latin faces used in the header and first screen. The
// extended glyphs in fonts.scss still load on demand.
const bodyFace = localFont({
	src: [
		{
			path: "../../node_modules/@fontsource/outfit/files/outfit-latin-500-normal.woff2",
			weight: "500"
		},
		{
			path: "../../node_modules/@fontsource/outfit/files/outfit-latin-700-normal.woff2",
			weight: "700"
		}
	],
	variable: "--outfit"
});
const spartan = localFont({
	src: "../../node_modules/@fontsource-variable/league-spartan/files/league-spartan-latin-wght-normal.woff2",
	weight: "100 900",
	variable: "--spartan"
});

export const metadata: Metadata = {
	metadataBase: new URL(SITE_URL),
	icons: { icon: "/favicon.ico" }
};
export const viewport: Viewport = {
	themeColor: "#000000",
	colorScheme: "dark"
};

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html
			data-scroll-behavior="smooth"
			lang="en"
			className={[bodyFace.variable, spartan.variable].join(" ")}
		>
			<body>
				<div className="site min-h-screen text-white">
					<a className="skip-link" href="#main-content">
						Skip to content
					</a>
					<SiteHeader />
					<main
						id="main-content"
						tabIndex={-1}
						className="min-w-0 text-lg"
					>
						{children}
					</main>
					<div className="site-shell site-footer-wrap">
						<Footer />
					</div>
					<NekoCompanion />
					<Analytics />
					<SpeedInsights />
				</div>
			</body>
		</html>
	);
}
