import Link from "next/link";

export default function CollectionLoading() {
	return (
		<div id="collection-loading" role="status">
			<p className="site-shell site-main text-xl font-medium text-zinc-300 md:text-2xl lg:text-3xl">
				Loading the collection…
				<noscript>
					{" "}
					<Link
						prefetch={false}
						className="underline"
						href="/records"
					>
						Browse the full record index without JavaScript
					</Link>
				</noscript>
			</p>
		</div>
	);
}
