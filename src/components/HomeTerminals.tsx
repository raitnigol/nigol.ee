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
			>
				<SshTranscript />
				<TerminalCommand command="help">
					<nav
						className="home-terminal__shortcuts"
						aria-label="Terminal shortcuts"
					>
						<a href="#profile">whoami</a>
						<a href="#links">ls links/</a>
						<a href="#projects">cat projects.txt</a>
						<a href="#work">cat work.txt</a>
						<a href="#about">cat about.txt</a>
						<a href="#music">cat music.txt</a>
						<a href="#spotify">spotifyctl status</a>
						<a href="#cowsay">cowsay</a>
					</nav>
				</TerminalCommand>
				<IdlePrompt />
			</TerminalWindow>

			<TerminalWindow
				id="cowsay"
				title="guest@nigol.ee — cowsay"
				ariaLabel="Cowsay"
			>
				<TerminalCommand command="cowsay &lt; copypasta.txt">
					<CowsayTerminal initial={copypastas[0].paragraphs} />
				</TerminalCommand>
				<IdlePrompt />
			</TerminalWindow>
		</div>
	);
}
