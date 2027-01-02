import type { ReactNode } from "react";

export function SessionPrompt() {
	return (
		<span className="home-terminal__prompt" aria-hidden>
			<span className="home-terminal__host">guest@nigol.ee:</span>~$
		</span>
	);
}

export function TerminalWindow({
	id,
	title,
	ariaLabel,
	children
}: {
	id?: string;
	title: string;
	ariaLabel: string;
	children: ReactNode;
}) {
	return (
		<section id={id} className="home-terminal" aria-label={ariaLabel}>
			<div className="home-terminal__chrome">
				<div className="home-terminal__dots" aria-hidden>
					<span />
					<span />
					<span />
				</div>
				<p className="home-terminal__title">{title}</p>
			</div>
			<div className="home-terminal__body">{children}</div>
		</section>
	);
}

export function TerminalCommand({
	command,
	children
}: {
	command: ReactNode;
	children?: ReactNode;
}) {
	return (
		<div className="home-terminal__block">
			<p className="home-terminal__line">
				<SessionPrompt />{" "}
				<span className="home-terminal__cmd">{command}</span>
			</p>
			{children ? (
				<div className="home-terminal__output">{children}</div>
			) : null}
		</div>
	);
}

export function IdlePrompt() {
	return (
		<p className="home-terminal__line home-terminal__line--idle">
			<SessionPrompt />{" "}
			<span className="home-terminal__cursor" aria-hidden />
		</p>
	);
}
