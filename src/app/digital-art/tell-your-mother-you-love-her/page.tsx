import { Poem } from "../../../components/Poem";
import { JsonLd } from "../../../components/JsonLd";
import { openingLine, poem } from "../../../data/writing";
import { pageMetadata } from "../../../lib/metadata";
import { SITE_URL } from "../../../lib/site";

export const metadata = pageMetadata(
	openingLine + " — a poem by Rait Nigol",
	poem.stanzas[0].join(" ") + " A poem by Rait Nigol.",
	poem.path
);
export default function PoemPage() {
	return (
		<div className="site-shell site-main">
			<JsonLd
				data={{
					"@context": "https://schema.org",
					"@type": "CreativeWork",
					genre: "Poetry",
					name: openingLine,
					url: SITE_URL + poem.path,
					author: {
						"@type": "Person",
						"@id": SITE_URL + "/#rait-nigol",
						name: "Rait Nigol"
					}
				}}
			/>
			<Poem standalone />
		</div>
	);
}
