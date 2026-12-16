// Catalogue text can contain markup. Keep it inside the JSON data block.
export function JsonLd({ data }: { data: object }) {
	return (
		<script
			type="application/ld+json"
			dangerouslySetInnerHTML={{
				__html: JSON.stringify(data).replace(/</g, "\\u003c")
			}}
		/>
	);
}
