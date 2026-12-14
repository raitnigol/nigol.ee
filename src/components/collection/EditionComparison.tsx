import { formatNames, recordPath } from "../../lib/recordPath";
import type { ShelfRecord } from "../../lib/shelfRecord";
import { RecordArt } from "./RecordArt";
import { plinthHref } from "../../lib/plinthLink";
import { ShelfLink } from "./Plinth";

const fields = [
	["Release date", "editionDate"],
	["Label", "label"],
	["Country", "country"],
	["Catalogue no.", "catalogNumber"],
	["Packaging", "packaging"],
	["Colour", "color"],
	["Tracks", "tracks"]
] as const;

export function EditionComparison({
	versions,
	current
}: {
	versions: ShelfRecord[];
	current: string;
}) {
	if (versions.length < 2) return null;
	return (
		<section
			id="editions"
			className="rr-editions"
			aria-label="Compare editions"
		>
			<h2>Compare {versions.length} editions</h2>
			<div
				className="rr-editions__scroll"
				role="region"
				aria-label="Editions side by side"
				tabIndex={0}
			>
				<table>
					<thead>
						<tr>
							<th scope="col">Edition</th>
							{versions.map(v => (
								<th
									key={v.id}
									scope="col"
									className={
										v.id === current ? "is-current" : ""
									}
								>
									<a
										href={recordPath(v.id)}
										aria-current={
											v.id === current
												? "page"
												: undefined
										}
									>
										<RecordArt record={v} slot="preview" />
										{v.mediaCount && v.mediaCount > 1
											? v.mediaCount + " × "
											: ""}
										{formatNames[v.format]}
									</a>
									<small>
										{v.id === current
											? "Viewing"
											: "View record →"}
									</small>
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{fields.map(
							([name, field]) =>
								versions.some(v => v[field] != null) && (
									<tr key={field}>
										<th scope="row">{name}</th>
										{versions.map(v => (
											<td key={v.id}>
												{v[field] ?? "—"}
											</td>
										))}
									</tr>
								)
						)}
						<tr>
							<th scope="row">Physical edition</th>
							{versions.map(v => (
								<td key={v.id}>
									{v.editionConfirmed
										? "Confirmed"
										: "Unconfirmed"}
								</td>
							))}
						</tr>
						{versions.some(v => plinthHref(v)) && (
							<tr className="rr-editions__room">
								<th scope="row">Plinth</th>
								{versions.map(v => (
									<td key={v.id}>
										<ShelfLink record={v} />
									</td>
								))}
							</tr>
						)}
					</tbody>
				</table>
			</div>
			{versions.some(
				v => v.metadataKind === "digital" && !v.editionConfirmed
			) && (
				<p className="rr-credit">
					Unconfirmed copies use digital release data where available.
				</p>
			)}
		</section>
	);
}
