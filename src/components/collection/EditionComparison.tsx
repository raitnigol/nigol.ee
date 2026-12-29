"use client";

import { localPath, translator } from "../../lib/i18n";
import { formatName, recordValue } from "../../lib/recordLabels";
import { useLocale } from "../useLocale";
import { recordPath } from "../../lib/recordPath";
import type { ShelfRecord } from "../../lib/shelfRecord";
import { RecordArt } from "./RecordArt";
import { plinthHref } from "../../lib/plinthLink";
import { ShelfLink } from "./Plinth";

const fields = [
	["Release date", "Ilmumisaeg", "editionDate"],
	["Label", "Plaadifirma", "label"],
	["Country", "Riik", "country"],
	["Catalogue no.", "Katalooginr", "catalogNumber"],
	["Barcode", "Vöötkood", "barcode"],
	["Packaging", "Ümbris", "packaging"],
	["Colour", "Värv", "color"],
	["Tracks", "Lugude arv", "tracks"]
] as const;

export function EditionComparison({
	versions,
	current
}: {
	versions: ShelfRecord[];
	current: string;
}) {
	const locale = useLocale();
	const t = translator(locale);
	if (versions.length < 2) return null;
	return (
		<section
			id="editions"
			className="rr-editions"
			aria-label={t("Compare editions", "Võrdle väljaandeid")}
		>
			<h2>
				{t(
					`Compare ${versions.length} editions`,
					`Võrdle ${versions.length} väljaannet`
				)}
			</h2>
			<div
				className="rr-editions__scroll"
				role="region"
				aria-label={t(
					"Editions side by side",
					"Väljaannete võrdlustabel"
				)}
				tabIndex={0}
			>
				<table>
					<thead>
						<tr>
							<th scope="col">{t("Edition", "Väljaanne")}</th>
							{versions.map(v => (
								<th
									key={v.id}
									scope="col"
									className={
										v.id === current ? "is-current" : ""
									}
								>
									<a
										href={localPath(recordPath(v), locale)}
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
										{formatName(v.format, locale)}
									</a>
									<small>
										{v.id === current
											? t("Viewing", "Praegu avatud")
											: t("View record", "Vaata plaati")}
									</small>
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{versions.some(v => v.edition) && (
							<tr>
								<th scope="row">{t("Copies", "Eksemplare")}</th>
								{versions.map(v => (
									<td key={v.id}>{v.edition?.count ?? 1}</td>
								))}
							</tr>
						)}
						{fields.map(
							([name, eesti, field]) =>
								versions.some(v => v[field] != null) && (
									<tr key={field}>
										<th scope="row">{t(name, eesti)}</th>
										{versions.map(v => (
											<td key={v.id}>
												{(field === "country" ||
												field === "packaging" ||
												field === "color"
													? recordValue(
															v[field],
															locale
													  )
													: v[field]) ?? "—"}
											</td>
										))}
									</tr>
								)
						)}
						<tr>
							<th scope="row">
								{t("Physical edition", "Füüsiline väljaanne")}
							</th>
							{versions.map(v => (
								<td key={v.id}>
									{v.editionConfirmed
										? t("Confirmed", "Kinnitatud")
										: t("Unconfirmed", "Kinnitamata")}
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
					{t(
						"Unconfirmed copies use digital release data where available.",
						"Kinnitamata väljaannete puhul kasutan võimaluse korral digiväljaande andmeid."
					)}
				</p>
			)}
		</section>
	);
}
