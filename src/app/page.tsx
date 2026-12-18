import "../styles/home-terminal.scss";
import "../styles/home-modern.css";
import "../styles/terminal-prompt.css";
import { Clock } from "../components/Clock";
import { HomeDetails, HomeProfile } from "../components/HomeProfile";
import { HomeShelf } from "../components/HomeShelf";
import { HomeTerminals } from "../components/HomeTerminals";
import { JsonLd } from "../components/JsonLd";
import { profileSchema } from "../lib/profileSchema";
import { pageMetadata } from "../lib/metadata";

const home = pageMetadata(
	"Rait Nigol — CISO & System Administrator",
	"Rait Nigol — Chief Information Security Officer & System Administrator at Estonian Internet Foundation.",
	"/"
);

export const metadata = {
	...home,
	alternates: {
		...home.alternates,
		languages: { en: "/", et: "/et", "x-default": "/" }
	},
	openGraph: { ...home.openGraph, alternateLocale: "et_EE" }
};

export default function Home() {
	return (
		<div className="site-shell site-main">
			<JsonLd data={profileSchema} />

			<div className="home">
				<HomeProfile />
				<HomeDetails />
				<HomeShelf />
				<HomeTerminals />
				<blockquote className="home__greeting">
					<p>
						&ldquo;Control can sometimes be an illusion, but
						sometimes you need illusion to gain control. Fantasy is
						an easy way to give meaning to the world, to cloak our
						harsh reality in escapist comfort. After all,
						isn&rsquo;t that why we surround ourselves with so many
						screens? So we can avoid seeing? So we can avoid each
						other? So we can avoid truth.&rdquo;
					</p>
					<footer>&mdash; Elliot Alderson</footer>
				</blockquote>
				<p className="home__clock">
					<Clock />
				</p>
			</div>
		</div>
	);
}
