import { type Locale, translator } from "../lib/i18n";
import { IntentLink } from "../components/IntentLink";
import {
	TerminalCommand,
	TerminalWindow,
	IdlePrompt
} from "../components/TerminalWindow";
import "../styles/home-terminal.scss";
import "../styles/writing.css";

export function MissingPage({ locale }: { locale: Locale }) {
	const t = translator(locale);
	return (
		<div className="site-shell site-main">
			<div className="lost-page">
				<TerminalWindow
					title="guest@nigol.ee — ssh"
					ariaLabel={t("Page not found", "Lehte ei leitud")}
				>
					<TerminalCommand command="cd requested-page">
						<h1>
							<span>404</span>{" "}
							{t("Page not found", "Lehte ei leitud")}
						</h1>
						<p>
							{t(
								"No such file or directory.",
								"Sellist faili ega kausta ei ole."
							)}
						</p>
					</TerminalCommand>
					<TerminalCommand command="ls ~/">
						<nav aria-label={t("Available pages", "Lehed")}>
							<IntentLink href="/">home/</IntentLink>
							<IntentLink href="/blog">blog/</IntentLink>
							<IntentLink href="/music">music/</IntentLink>
							<IntentLink href="/physical-media">
								physical-media/
							</IntentLink>
							<IntentLink href="/digital-art">
								digital-art/
							</IntentLink>
						</nav>
					</TerminalCommand>
					<IdlePrompt />
				</TerminalWindow>
			</div>
		</div>
	);
}
