import { type Locale, translator } from "../lib/i18n";
import { poem } from "../data/writing";
import "../styles/poem.css";

export function Poem({ locale }: { locale: Locale }) {
	return (
		<article
			className="verse"
			aria-label={translator(locale)(
				"Poem by Rait Nigol",
				"Rait Nigoli luuletus"
			)}
		>
			{poem.stanzas.map(stanza => (
				<p lang="en" key={stanza[0]}>
					{stanza.join("\n")}
				</p>
			))}
			<footer>Rait Nigol</footer>
		</article>
	);
}
