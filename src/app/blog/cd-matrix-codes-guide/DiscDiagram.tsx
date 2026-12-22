import { translator, type Locale } from "../../../lib/i18n";

export function DiscDiagram({ locale }: { locale: Locale }) {
	const t = translator(locale);
	const titleId = `cd-disc-title-${locale}`;
	const descriptionId = `cd-disc-description-${locale}`;
	return (
		<figure className="cd-diagram">
			<svg
				viewBox="0 0 360 360"
				role="img"
				aria-labelledby={`${titleId} ${descriptionId}`}
			>
				<title id={titleId}>
					{t("Where to look for CD codes", "Kust CD koode otsida")}
				</title>
				<desc id={descriptionId}>
					{t(
						"A simplified view of the underside of a CD. Number 1 marks the inner hub, number 2 the mirror band and number 3 the program area. The legend explains which codes to look for.",
						"Lihtsustatud vaade CD lugemisküljele. Number 1 tähistab sisemist läbipaistvat osa, number 2 peegelpinnaga rõngast ja number 3 ala, kuhu on salvestatud heli. Selgitused on joonise all."
					)}
				</desc>
				<circle className="cd-disc-program" cx="180" cy="180" r="156" />
				<circle className="cd-disc-track" cx="180" cy="180" r="144" />
				<circle className="cd-disc-track" cx="180" cy="180" r="132" />
				<circle className="cd-disc-track" cx="180" cy="180" r="120" />
				<circle className="cd-disc-track" cx="180" cy="180" r="108" />
				<circle className="cd-disc-track" cx="180" cy="180" r="96" />
				<circle className="cd-disc-track" cx="180" cy="180" r="84" />
				<circle className="cd-disc-mirror" cx="180" cy="180" r="70" />
				<circle className="cd-disc-hub" cx="180" cy="180" r="46" />
				<circle className="cd-disc-hole" cx="180" cy="180" r="18" />
				<g className="cd-disc-marker" aria-hidden="true">
					<circle cx="148" cy="180" r="12" />
					<text x="148" y="180">
						1
					</text>
					<circle cx="238" cy="180" r="12" />
					<text x="238" y="180">
						2
					</text>
					<circle cx="180" cy="69" r="12" />
					<text x="180" y="69">
						3
					</text>
				</g>
			</svg>
			<figcaption>
				<p className="cd-diagram-note">
					{t(
						"Simplified CD underside schematic. Not to scale; code positions vary between manufacturers.",
						"Lihtsustatud skeem CD lugemisküljest. Skeem ei ole mõõtkavas; koodide asukoht sõltub tootjast."
					)}
				</p>
				<ol>
					<li>
						<strong>
							{t("Inner hub.", "Sisemine läbipaistev osa.")}
						</strong>{" "}
						{t(
							"Look for the mould SID code. It can be faint; inspect both sides of the disc.",
							"Siit otsi vormi SID-koodi (mould SID). See võib olla väga õrnalt nähtav, seega vaata plaati mõlemalt poolt."
						)}
					</li>
					<li>
						<strong>
							{t("Mirror band.", "Peegelpinnaga rõngas.")}
						</strong>{" "}
						{t(
							"Look for the matrix string and, where present, the mastering SID code.",
							"Siin on tavaliselt maatriksikood ja olemasolu korral ka mastering SID-kood."
						)}
					</li>
					<li>
						<strong>
							{t("Program area.", "Heli salvestusala.")}
						</strong>{" "}
						{t(
							"This is where the audio is recorded. The rings in this drawing only indicate the area; a real disc has a spiral track.",
							"Siia on salvestatud heli. Joonise rõngad tähistavad ainult seda ala; päris plaadil kulgeb rada spiraalina."
						)}
					</li>
				</ol>
			</figcaption>
		</figure>
	);
}
