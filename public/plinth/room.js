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
	let pending = target;
	const dispose = mountDisplay({
		records: "/records",
		tabletop: source.tabletop,
		booklet: source.booklet,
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
	send("ready");
	window.addEventListener("pagehide", event => {
		// The feed handles suspension and a fresh membership check on bfcache restore.
		if (!event.persisted) dispose();
	});
}

if (frame) start().catch(() => send("error"));
