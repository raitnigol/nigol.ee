import { poem, openingLine } from "../data/writing";
import { CopyLink } from "./CopyLink";
import { IntentLink } from "./IntentLink";
import "../styles/poem.css";

export function Poem({ standalone = false }: { standalone?: boolean }) {
	const Heading = standalone ? "h1" : "h2";
	return (
		<article
			id="poem"
			className={standalone ? "verse" : "verse verse-inline"}
			aria-label="Poem by Rait Nigol"
		>
			<header>
				{standalone ? (
					<IntentLink href="/digital-art#poem">
						Digital art
					</IntentLink>
				) : (
					<span>Poem</span>
				)}
				<nav aria-label="Poem links">
					{!standalone && (
						<IntentLink href={poem.path}>Open poem</IntentLink>
					)}
					<CopyLink
						href={poem.path}
						label="Copy link"
						className="focus-ring"
					/>
				</nav>
			</header>
			<div className="verse-lines">
				<Heading>{openingLine}</Heading>
				{poem.stanzas.map((stanza, i) => (
					<p key={stanza[0]}>{stanza.slice(i ? 0 : 1).join("\n")}</p>
				))}
			</div>
			<footer>Rait Nigol</footer>
		</article>
	);
}
