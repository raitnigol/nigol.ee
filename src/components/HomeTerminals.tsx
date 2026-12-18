import next from "next/package.json";
import react from "react/package.json";
import { shortcuts } from "../lib/terminalCommands";
import { IntentLink } from "./IntentLink";
import { TerminalPrompt } from "./TerminalPrompt";
import { copypastas } from "../data/copypastas";
import { CowsayTerminal } from "./CowsayTerminal";
import Spotify from "./Spotify";
import { SshTranscript } from "./SshTranscript";
import { IdlePrompt, TerminalCommand, TerminalWindow } from "./TerminalWindow";

export function HomeTerminals() {
	return (
		<div className="home-terminals">
			<TerminalWindow
				id="spotify"
				title="guest@nigol.ee — spotify"
				ariaLabel="Spotify activity"
			>
				<TerminalCommand command="spotifyctl status">
					<Spotify showArtwork />
				</TerminalCommand>
				<IdlePrompt />
			</TerminalWindow>

			<TerminalWindow
				title="guest@nigol.ee — ssh"
				ariaLabel="SSH session"
				id="terminal"
			>
				<SshTranscript />
				<TerminalCommand command="help">
					<nav
						className="home-terminal__shortcuts"
						aria-label="Terminal shortcuts"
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
				<TerminalPrompt next={next.version} react={react.version} />
			</TerminalWindow>

			<TerminalWindow
				id="cowsay"
				title="guest@nigol.ee — cowsay"
				ariaLabel="Cowsay"
			>
				<CowsayTerminal initial={copypastas[0].paragraphs} />
				<IdlePrompt />
			</TerminalWindow>
		</div>
	);
}
