import "../styles/home-terminal.scss";
import "../styles/home-modern.css";
import "../styles/home-listening.css";
import "../styles/terminal-prompt.css";
import { Clock } from "../components/Clock";
import { HomeDetails, HomeProfile } from "../components/HomeProfile";
import { HomeShelf } from "../components/HomeShelf";
import Spotify from "../components/Spotify";
import { HomeTerminals } from "../components/HomeTerminals";
import { JsonLd } from "../components/JsonLd";
import { profileSchemaFor } from "../lib/profileSchema";
import { pageMetadata } from "../lib/metadata";
import { type Locale, translator } from "../lib/i18n";

export function homeMetadata(locale: Locale) {
	const t = translator(locale);
	return pageMetadata(
		t(
			"Rait Nigol — CISO & System Administrator",
			"Rait Nigol — infoturbejuht ja süsteemiadministraator"
		),
		t(
			"Rait Nigol — Chief Information Security Officer & System Administrator at Estonian Internet Foundation.",
			"Rait Nigol — Eesti Interneti Sihtasutuse infoturbejuht ja süsteemiadministraator."
		),
		"/",
		locale
	);
}

export function Home({ locale }: { locale: Locale }) {
	return (
		<div className="site-shell site-main">
			<JsonLd data={profileSchemaFor(locale)} />

			<div className="home">
				<HomeProfile locale={locale} />
				<HomeDetails locale={locale} />
				<HomeShelf locale={locale} />
				<Spotify />
				<HomeTerminals locale={locale} />
				<blockquote className="home__greeting" lang="en">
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
					<Clock locale={locale} />
				</p>
			</div>
		</div>
	);
}
