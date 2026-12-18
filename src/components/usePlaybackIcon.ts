import { useEffect } from "react";
import monogram from "../assets/nigol.png";

// The ordinary site icon stays in place. The most recent icon takes
// precedence only while the existing now-playing sample is active.
export function usePlaybackIcon(active: boolean) {
	useEffect(() => {
		if (!active) return;
		const icon = document.createElement("link");
		icon.rel = "icon";
		icon.type = "image/png";
		icon.dataset.playbackIcon = "";
		const image = new Image();
		let connected = navigator.onLine;
		const hide = () => {
			connected = false;
			icon.remove();
		};
		const show = () => {
			connected = true;
			if (icon.href && !icon.isConnected) document.head.append(icon);
		};
		image.onload = () => {
			const canvas = document.createElement("canvas");
			canvas.width = canvas.height = 64;
			const ctx = canvas.getContext("2d");
			if (!ctx) return;
			ctx.drawImage(image, 0, 0, 64, 64);
			ctx.fillStyle = "#050506";
			ctx.beginPath();
			ctx.arc(49, 49, 15, 0, Math.PI * 2);
			ctx.fill();
			ctx.fillStyle = "#77e7c7";
			ctx.fillRect(40, 46, 4, 10);
			ctx.fillRect(47, 39, 4, 17);
			ctx.fillRect(54, 43, 4, 13);
			icon.href = canvas.toDataURL();
			if (connected) show();
		};
		window.addEventListener("offline", hide);
		window.addEventListener("online", show);
		image.src = monogram.src;
		return () => {
			image.onload = null;
			window.removeEventListener("offline", hide);
			window.removeEventListener("online", show);
			hide();
		};
	}, [active]);
}
