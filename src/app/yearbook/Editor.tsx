"use client";

import { useState } from "react";
import { translator, type Locale } from "../../lib/i18n";

export type Choice = { id: string; label: string; href: string };

// Draft only. No account, storage, server action, analytics event or URL state.
export function Editor({
	year,
	locale,
	options
}: {
	year: number;
	locale: Locale;
	options: Choice[];
}) {
	const t = translator(locale);
	const [ids, setIds] = useState<string[]>([]);
	const [pick, setPick] = useState("");
	const [note, setNote] = useState("");
	const chosen = options.filter(item => ids.includes(item.id));
	const dirty = !!(ids.length || pick.trim() || note.trim());
	const title = t("My highlights", "Minu valik");
	const finding = t("Favourite discovery", "Lemmikleid");
	const closing = t("Closing note", "Lõpusõna");

	function save() {
		const text = [
			"nigol.ee / " + year + " / " + locale,
			...chosen.map(row => "- " + row.label + " (" + row.id + ")"),
			pick.trim() && finding + "\n" + pick.trim(),
			note.trim() && closing + "\n" + note.trim()
		]
			.filter(Boolean)
			.join("\n\n");
		const url = URL.createObjectURL(
			new Blob([text], { type: "text/plain;charset=utf-8" })
		);
		const a = document.createElement("a");
		a.href = url;
		a.download = "nigol.ee-" + year + "-" + locale + ".txt";
		a.click();
		window.setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	return (
		<section className="yb-editor" aria-labelledby="edit-title" id="edit">
			<div>
				<p className="yb-label">
					{t("Draft only", "Ainult mustandis")}
				</p>
				<h2 id="edit-title">{t("Your picks", "Sinu valik")}</h2>
				<p>
					{t(
						"Choose your highlights and write the last lines. Nothing is sent or published. Save a copy before reloading or switching languages.",
						"Vali tähtsamad hetked ja kirjuta lõpusõna. Midagi ei saadeta ega avaldata. Enne lehe uuesti laadimist või keele vahetamist salvesta koopia."
					)}
				</p>
			</div>
			<div className="yb-fields">
				{options.length > 0 && (
					<fieldset>
						<legend>{title}</legend>
						{options.map(item => (
							<label key={item.id}>
								<input
									type="checkbox"
									checked={ids.includes(item.id)}
									onChange={event => {
										const on = event.target.checked;
										setIds(old =>
											on
												? [...old, item.id]
												: old.filter(
														id => id !== item.id
												  )
										);
									}}
								/>
								<span>{item.label}</span>
							</label>
						))}
					</fieldset>
				)}
				<label>
					{finding}
					<input
						type="text"
						maxLength={180}
						value={pick}
						autoComplete="off"
						placeholder={t(
							"Artist and record title",
							"Esitaja ja plaadi pealkiri"
						)}
						onChange={event => setPick(event.target.value)}
					/>
				</label>
				<label>
					{closing}
					<textarea
						rows={4}
						maxLength={1600}
						value={note}
						autoComplete="off"
						placeholder={t(
							"What do you want to remember?",
							"Mis võiks sellest aastast meelde jääda?"
						)}
						onChange={event => setNote(event.target.value)}
					/>
				</label>
				{dirty && (
					<div className="yb-proof">
						<p className="yb-label">
							{t("Your preview", "Sinu eelvaade")}
						</p>
						{chosen.length > 0 && (
							<ul>
								{chosen.map(item => (
									<li key={item.id}>{item.label}</li>
								))}
							</ul>
						)}
						{pick.trim() && (
							<p>
								{finding} — {pick.trim()}
							</p>
						)}
						{note.trim() && <p>{note.trim()}</p>}
					</div>
				)}
				<button type="button" onClick={save} disabled={!dirty}>
					{t("Save choices", "Salvesta valik")}{" "}
					<span aria-hidden="true">↓</span>
				</button>
			</div>
		</section>
	);
}
