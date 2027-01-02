import { type Locale, translator } from "./i18n";

export function sshHostVerification(locale: Locale) {
	const t = translator(locale);
	return [
		t(
			"The authenticity of host 'nigol.ee' can't be established.",
			"Serveri 'nigol.ee' ehtsust ei saa kinnitada."
		),
		t("ED25519 key fingerprint is ", "ED25519 võtme sõrmejälg on ") +
			"SHA256:cR6d6V8xJzjE8zzv9Q8kK5fFq2sYw0lVx0m9Nq2vH1A",
		t(
			"Are you sure you want to continue connecting (yes/no/[fingerprint])? yes",
			"Kas soovid ühenduse loomist jätkata (yes/no/[sõrmejälg])? yes"
		),
		t(
			"Warning: Permanently added 'nigol.ee' (ED25519) to the list of known hosts.",
			"Hoiatus: 'nigol.ee' (ED25519) lisati püsivalt tuntud serverite loendisse."
		)
	];
}

export function sshLoginBanner(locale: Locale) {
	const t = translator(locale);
	return [
		t(
			'Authenticated to nigol.ee using "publickey".',
			"Autentimine serveris nigol.ee avaliku võtmega õnnestus."
		),
		"Linux nigol-ee 6.12.0-trixie-amd64 #1 SMP PREEMPT_DYNAMIC Debian 13 x86_64",
		"Debian GNU/Linux 13 (trixie)"
	];
}

/** OpenSSH-style `Last login` timestamp in the visitor's local timezone. */
export function formatSshLastLogin(
	at: Date,
	ip?: string,
	locale: Locale = "en"
): string {
	const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

	if (locale === "et") {
		const stamp = at.toLocaleString("et-EE", {
			dateStyle: "medium",
			timeStyle: "medium",
			timeZone
		});
		return (
			"Viimane sisselogimine: " + stamp + (ip ? " aadressilt " + ip : "")
		);
	}
	const weekday = at.toLocaleDateString("en-US", {
		weekday: "short",
		timeZone
	});
	const month = at.toLocaleDateString("en-US", { month: "short", timeZone });
	const day = String(
		Number(at.toLocaleDateString("en-US", { day: "numeric", timeZone }))
	).padStart(2, " ");
	const time = at.toLocaleTimeString("en-GB", {
		timeZone,
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
		hour12: false
	});
	const year = at.toLocaleDateString("en-US", { year: "numeric", timeZone });

	return `Last login: ${weekday} ${month} ${day} ${time} ${year} ${
		ip ? `from ${ip}` : ""
	}`.trimEnd();
}
