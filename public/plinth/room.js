// Same-origin adapter for the pinned, playback-free Plinth display.
const frame = window.frameElement;
const send = type => parent.postMessage("plinth:" + type, parent.location.origin);
const $ = query => document.querySelector(query);

async function start() {
	const { release, copy } = frame.dataset;
	if (!/^\/plinth\/[0-9a-f]{16}$/.test(release)) throw Error("Unknown display");
	const [{ mountDisplay }, { publishedSource }] = await Promise.all([
		import(release + "/display-room.js"),
		import(release + "/published-source.js")
	]);
	const target = /^[\w-]{1,256}$/.test(copy) ? copy : null;
	const source = publishedSource("embedded");
	let pending = target, activeBook;
	const dispose = mountDisplay({
		records: "/records",
		booklet(item, anchor) {
			const book = activeBook = source.booklet(item, anchor);
			// A late booklet response must never move Open case under the pointer.
			const launch = anchor.previousElementSibling;
			if (launch?.classList.contains("pr-launch")) anchor.after(launch);
			return () => { book(); if (book === activeBook) activeBook = null; };
		},
		copy: target,
		connect(render) {
			return source.connect(state => {
				render(state);
				if (!pending || state.status !== "ready") return;
				// A copy can be withdrawn or moved to the index between page load
				// and entry. Never substitute a similar title or another edition.
				const requested = pending;
				pending = null;
				const row = Array.from(document.querySelectorAll(".bs-row"))
					.find(node => node.dataset.id === requested);
				if (row instanceof HTMLButtonElement) return;
				const notice = document.createElement("p");
				notice.className = "room-notice";
				notice.role = "status";
				notice.textContent = row ? "This edition is in the record index only."
					: "This copy is no longer on the public shelves.";
				$(".bs-source").after(notice);
				setTimeout(() => notice.remove(), 6500);
			}, target);
		}
	});
	const stopCase = bindCases(() => activeBook);
	send("ready");
	window.addEventListener("pagehide", event => {
		// The feed handles suspension and a fresh membership check on bfcache restore.
		if (!event.persisted) { stopCase(); dispose(); }
	});
}

// Open the public reader's last approved page inside the lid. Albums
// without a booklet keep the inspector's already-approved front print.
function bindCases(getBook) {
	const host = $(".bs-object");
	const controls = $(".bs-book");
	let active, current;
	const cleanup = () => {
		active?.abort();
		active = null;
		controls.replaceChildren();
		controls.hidden = true;
	};
	function update() {
		const item = host.querySelector(".pc-jewel:not(.pc-double)");
		const id = $(".bs-permalink").getAttribute("href");
		const wasOpen = id === current && controls.querySelector('[aria-expanded="true"]');
		const wasLifted = wasOpen && controls.querySelector('[aria-pressed="true"]');
		cleanup();
		current = item && id;
		if (!item || !id) return;
		const body = item.querySelector(".pc-body");
		const approved = body.querySelector(".pc-compact canvas");
		const title = $(".bs-title").textContent;
		const artist = $(".bs-artist").textContent;
		const toggle = document.createElement("button");
		const lift = document.createElement("button");
		const credit = document.createElement("span");
		credit.textContent = approved ? "Approved disc image" : "Plinth disc label";
		controls.append(toggle, lift, credit);
		controls.hidden = false;
		active = new AbortController();
		const signal = active.signal;
		let inside, returning;
		function reveal() {
			if (inside) return;
			inside = document.createElement("div");
			inside.className = "j-tray";
			inside.innerHTML = '<div class="pc-hinge"></div><div class="j-well"></div><div class="j-hub"></div>';
			const paper = document.createElement("div");
			paper.className = "j-liner";
			const label = document.createElement("div");
			label.className = "j-paper";
			const cover = host.dataset.printed === "yes" && body.querySelector(".pc-front canvas.pc-art");
			if (cover) {
				const page = document.createElement("canvas");
				page.width = cover.width;
				page.height = cover.height;
				page.getContext("2d").drawImage(cover, 0, 0);
				label.append(page);
				label.classList.add("j-printed");
			} else {
				const text = document.createElement("strong");
				text.textContent = title;
				const name = document.createElement("em");
				name.textContent = artist;
				label.append(name, text);
			}
			getBook()?.insert(label, signal);
			paper.append(label);
			const cd = document.createElement("div");
			cd.className = "j-disc";
			const canvas = document.createElement("canvas");
			canvas.width = canvas.height = 1200;
			const g = canvas.getContext("2d");
			if (approved) {
				g.drawImage(approved, 0, 0, 1200, 1200);
			} else {
				// Only the sleeve stock colour crosses over to the generic
				// label. A cover crop would leave stray letters around the rim.
				g.save();
				g.strokeStyle = getComputedStyle(item).getPropertyValue("--pc-stock").trim();
				for (const [radius, weight] of [[548, 28], [569, 4], [526, 3]]) {
					g.beginPath();
					g.arc(600, 600, radius, 0, Math.PI * 2);
					g.lineWidth = weight;
					g.stroke();
				}
				g.restore();
				g.textAlign = "center";
				g.fillStyle = "#19191c";
				g.font = "600 38px sans-serif";
				g.fillText(artist, 600, 280, 664);
				g.font = "bold 63px Georgia, serif";
				g.fillText(title, 600, 365, 778);
				g.font = "bold 28px monospace";
				g.fillText("P L I N T H   /   C D", 600, 952);
				for (const r of [224,228,508,579]) {
					g.beginPath();
					g.arc(600, 600, r, 0, Math.PI * 2);
					g.strokeStyle = "#28272a88";
					g.lineWidth = 2.4;
					g.stroke();
				}
			}
			cd.append(canvas);
			body.append(inside, paper, cd);
			item.classList.add("j-equipped");
			signal.addEventListener("abort", () => clearTimeout(returning), { once: true });
			// Establish the closed position before the first hinge transition.
			void paper.offsetWidth;
		}
		function raised(value) {
			item.classList.toggle("j-lifted", value);
			lift.textContent = value ? "Reseat disc" : "Lift disc";
			lift.setAttribute("aria-pressed", String(value));
		}
		function open(value) {
			clearTimeout(returning);
			if (value) {
				item.classList.remove("j-returning");
				$('[data-angle="0"]').click();
				reveal();
			} else if (item.classList.contains("j-open")) {
				// End the transition before handing rotation back to pointer events.
				item.classList.add("j-returning");
				returning = setTimeout(() => item.classList.remove("j-returning"), 360);
			}
			raised(false);
			lift.hidden = credit.hidden = !value;
			item.classList.toggle("j-open", value);
			toggle.setAttribute("aria-expanded", String(value));
			toggle.textContent = value ? "Close case" : "Open case";
		}
		const opened = () => item.classList.contains("j-open");
		toggle.onclick = () => open(!opened());
		lift.onclick = () => raised(!item.classList.contains("j-lifted"));
		// Return control to the stock inspector before any rotation or handoff.
		document.addEventListener("click", event => {
			if (opened() && event.target.closest("[data-angle],[data-go]")) open(false);
		}, { capture: true, signal });
		$(".bs-stage").addEventListener("pointerdown", event => {
			if (event.target.closest(".j-paper.pr-present")) return;
			if (opened()) open(false);
			item.classList.remove("j-returning");
		}, { capture: true, signal });
		window.addEventListener("keydown", event => {
			if (!opened() || $(".pr-reader[open]")) return;
			if (event.key === "Escape") {
				event.preventDefault();
				event.stopImmediatePropagation();
				if (item.classList.contains("j-lifted")) raised(false);
				else { open(false); toggle.focus({ preventScroll: true }); }
			} else if (event.key.startsWith("Arrow") || event.target === host && [" ", "Enter"].includes(event.key)) {
				open(false);
			}
		}, { capture: true, signal });
		open(Boolean(wasOpen));
		if (wasLifted) raised(true);
	}
	const observer = new MutationObserver(update);
	observer.observe(host, { childList: true });
	update();
	return () => { observer.disconnect(); cleanup(); };
}

if (frame) start().catch(() => send("error"));
