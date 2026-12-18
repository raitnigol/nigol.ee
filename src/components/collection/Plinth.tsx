"use client";

import { useLocale } from "../useLocale";
import { basePath, localPath, translator } from "../../lib/i18n";
import { useEffect, useRef, useState } from "react";
import build from "../../lib/plinthBuild.json";
import { browse, isPlinthTarget, plinthEnabled, plinthHref } from "../../lib/plinthLink";
import type { ShelfRecord } from "../../lib/shelfRecord";

const shell = `<!doctype html>
<html lang="en" data-public-shelves>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<title>Plinth · Nõlvaku</title>
<link rel="stylesheet" href="${build.basePath}/style.css">
<link rel="stylesheet" href="${build.basePath}/shelves.css">
<link rel="stylesheet" href="${build.basePath}/casework.css">
<link rel="stylesheet" href="/plinth/room.css?v=${build.commit.slice(0,16)}">
</head>
<body>
<main id="stage" class="stage bay-open">
  <div id="scene" class="scene"></div>
  <div class="bs-rooms glass" aria-label="Room camera" role="group">
    <button id="studio" aria-pressed="true">Room</button>
    <button id="overhead" aria-pressed="false">Record</button>
    <button id="orbit" aria-pressed="false">Orbit</button>
  </div>
</main>
<script type="module" src="/plinth/room.js?v=${build.commit.slice(0,16)}-2"></script>
</body></html>`;

type Target = Pick<ShelfRecord, "copyId" | "title" | "artist" | "format">;

export function ShelfLink({ record, compact }: { record?: Target; compact?: boolean }) {
	const locale = useLocale();
	const t = translator(locale);
	const href = plinthHref(record);
	if (!href) return null;
	const copy = record?.copyId ?? browse;
	const label = record ? t("Show on shelf", "Näita riiulil") : t("Explore in 3D", "Vaata 3D-s");
	return (
		<a
			className={"rr-shelf-link" + (compact ? " rr-shelf-compact" : "")}
			href={localPath(href, locale)}
			data-plinth={copy}
			aria-haspopup="dialog"
			title={label}
			aria-label={record ? label + " · " + record.artist + " — " + record.title : label}
		>
			<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
				strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
				<path d="M3 20h18M5 16V4h3v12H5Zm7-12v12m3-11 4 11" />
			</svg>
			{!compact && <span>{label}</span>}
		</a>
	);
}

function currentCopy() {
	const id = new URL(location.href).searchParams.get("shelf");
	return id && isPlinthTarget(id) ? id : null;
}

// A single modal per route. Never mount a renderer for a row or on hover.
export function PlinthHost() {
	const [copy, setCopy] = useState<string | null>(null);
	useEffect(() => {
		if (!plinthEnabled) return;
		function sync() {
			setCopy(currentCopy());
		}
		function open(event: MouseEvent) {
			if (event.defaultPrevented || event.button || event.metaKey ||
				event.ctrlKey || event.shiftKey || event.altKey) return;
			const link = event.target instanceof Element && event.target.closest("a[data-plinth]");
			if (!(link instanceof HTMLAnchorElement)) return;
			const id = link.dataset.plinth;
			if (!id || !isPlinthTarget(id)) return;
			event.preventDefault();
			const url = new URL(location.href);
			url.searchParams.set("shelf", id);
			history.pushState({ ...history.state, plinthVisit: id }, "", url);
			sync();
		}
		sync();
		document.addEventListener("click", open);
		window.addEventListener("popstate", sync);
		window.addEventListener("pageshow", sync);
		return () => {
			document.removeEventListener("click", open);
			window.removeEventListener("popstate", sync);
			window.removeEventListener("pageshow", sync);
		};
	}, []);

	function close() {
		if (history.state?.plinthVisit === copy) {
			history.back();
			return;
		}
		const url = new URL(location.href);
		url.searchParams.delete("shelf");
		history.replaceState(history.state, "", url);
		setCopy(null);
	}
	return copy ? <Viewer key={copy} copy={copy} close={close} /> : null;
}

function Viewer({ copy, close }: { copy: string; close: () => void }) {
	const et = useLocale() === "et";
	const modal = useRef<HTMLDialogElement>(null);
	const frame = useRef<HTMLIFrameElement>(null);
	const [message, setMessage] = useState(et ? "Avan kuulamistuba…" : "Opening the room…");
	useEffect(() => {
		const dialog = modal.current!;
		const opener = document.activeElement;
		const timer = window.setTimeout(() => {
			setMessage(et ? "Kuulamistoa avamine võtab tavalisest kauem aega. Võid alati plaadikogusse tagasi minna." : "The room is taking longer than usual. You can return to the collection at any time.");
		}, 15000);
		function status(event: MessageEvent) {
			if (event.source !== frame.current?.contentWindow || event.origin !== location.origin) return;
			if (event.data === "plinth:ready" || event.data === "plinth:error") {
				clearTimeout(timer);
				setMessage(event.data === "plinth:ready" ? "" : et ? "3D-tuba pole saadaval. Proovi plaadikogust uuesti." : "The 3D room is unavailable. Try again from the collection.");
			}
		}
		window.addEventListener("message", status);
		dialog.showModal();
		return () => {
			clearTimeout(timer);
			window.removeEventListener("message", status);
			dialog.close();
			if (opener instanceof HTMLElement && opener.isConnected)
				opener.focus({ preventScroll: true });
		};
	}, [et]);
	return (
		<dialog ref={modal} className="rr-plinth" aria-label={et ? "Plinthi kuulamistuba" : "Plinth listening room"}
			onCancel={event => { event.preventDefault(); close(); }}>
			<header>
				<button type="button" onClick={close} autoFocus>
					<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
						strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
						<path d="M20 12H4m7-7-7 7 7 7"/>
					</svg>
					<span>{basePath(location.pathname).startsWith("/records/") || location.hash.startsWith("#record=")
						? (et ? "Tagasi plaadi juurde" : "Back to record") : (et ? "Tagasi plaadikogusse" : "Back to collection")}</span>
				</button>
			</header>
			<div className="rr-plinth-frame">
				{message && <p role="status">{message}</p>}
				<iframe
					ref={frame}
					title={et ? "Tutvu avaliku plaadikoguga 3D-s" : "Explore the public collection in 3D"}
					data-copy={copy === browse ? "" : copy}
					data-release={build.basePath}
					srcDoc={shell}
					referrerPolicy="no-referrer"
				/>
			</div>
		</dialog>
	);
}
