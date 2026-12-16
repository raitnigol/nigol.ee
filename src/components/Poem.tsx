import { poem } from "../data/writing";
import "../styles/poem.css";

export function Poem() {
	return (
		<article className="verse" aria-label="Poem by Rait Nigol">
			{poem.stanzas.map(stanza => (
				<p key={stanza[0]}>{stanza.join("\n")}</p>
			))}
			<footer>Rait Nigol</footer>
		</article>
	);
}
