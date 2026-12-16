import type { Metadata } from "next";
import { IntentLink } from "../components/IntentLink";
import {
	TerminalCommand,
	TerminalWindow,
	IdlePrompt
} from "../components/TerminalWindow";
import "../styles/home-terminal.scss";
import "../styles/writing.css";

export const metadata: Metadata = {
	title: { absolute: "404 — Page not found · nigol.ee" },
	robots: { index: false, follow: true }
};
export default function NotFound() {
	return (
		<div className="site-shell site-main">
			<div className="lost-page">
				<TerminalWindow
					title="guest@nigol.ee — ssh"
					ariaLabel="Page not found"
				>
					<TerminalCommand command="cd requested-page">
						<h1>
							<span>404</span> Page not found
						</h1>
						<p>No such file or directory.</p>
					</TerminalCommand>
					<TerminalCommand command="ls ~/">
						<nav aria-label="Available pages">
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
