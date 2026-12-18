import next from "next/package.json";
import react from "react/package.json";
import { type Locale, translator } from "../lib/i18n";
import { shortcutsFor } from "../lib/terminalCommands";
import { IntentLink } from "./IntentLink";
import { TerminalPrompt } from "./TerminalPrompt";
import { copypastas } from "../data/copypastas";
import { CowsayTerminal } from "./CowsayTerminal";
import Spotify from "./Spotify";
import { SshTranscript } from "./SshTranscript";
import { IdlePrompt, TerminalCommand, TerminalWindow } from "./TerminalWindow";

export function HomeTerminals({ locale = "en" }: { locale?: Locale }) {
	const t = translator(locale);
	const shortcuts = shortcutsFor(locale);
	return (
		<div className="home-terminals">
			<TerminalWindow
				id="spotify"
				title="guest@nigol.ee — spotify"
				ariaLabel={t("Spotify activity", "Spotify kuulamine")}
			>
				<TerminalCommand command="spotifyctl status">
					<Spotify showArtwork />
				</TerminalCommand>
				<IdlePrompt />
			</TerminalWindow>

			<TerminalWindow
				title="guest@nigol.ee — ssh"
				ariaLabel={t("SSH session", "SSH-seanss")}
				id="terminal"
			>
				<SshTranscript locale={locale} />
				<TerminalCommand command="help">
					<nav
						className="home-terminal__shortcuts"
						aria-label={t(
							"Terminal shortcuts",
							"Terminali otseteed"
						)}
					>
						{shortcuts.map(([name, href, label]) =>
							href.startsWith("#") ? (
								<a key={name} href={href} title={label}>
									{name}
								</a>
							) : (
								<IntentLink key={name} href={href}>
									{name}
								</IntentLink>
							)
						)}
					</nav>
				</TerminalCommand>
				<TerminalPrompt
					locale={locale}
					next={next.version}
					react={react.version}
				/>
			</TerminalWindow>

			<TerminalWindow
				id="cowsay"
				title="guest@nigol.ee — cowsay"
				ariaLabel="Cowsay"
			>
				<CowsayTerminal
					locale={locale}
					initial={copypastas[0].paragraphs}
				/>
				<IdlePrompt />
			</TerminalWindow>
		</div>
	);
}
