export type Recovery = {
	retry: (button: HTMLButtonElement) => void;
	pending: boolean;
};

export function ListeningRetry({
	recovery,
	inline = false
}: {
	recovery: Recovery;
	inline?: boolean;
}) {
	const { retry, pending } = recovery;
	// Native disabled blurs the control mid-request in some browsers.
	return (
		<button
			type="button"
			className={inline ? "rr-link-button" : "rr-button"}
			aria-disabled={pending}
			onClick={event => {
				if (!pending) retry(event.currentTarget);
			}}
		>
			{pending ? "Retrying…" : "Try again"}
		</button>
	);
}

// Prefer a restored item the reader can already see. The full-outage retry
// stays visible even when the first chart is several screens above it.
export function focusRecoveredContent(scope: HTMLElement) {
	if (!scope.isConnected || document.activeElement !== document.body) return;
	const targets = scope.matches("p")
		? [scope]
		: Array.from(
				scope.querySelectorAll<HTMLElement>(
					'[aria-roledescription="carousel"] a, [data-chart-message]'
				)
		  );
	const visible = targets.find(element => {
		const box = element.getBoundingClientRect();
		return (
			box.width > 0 &&
			box.height > 0 &&
			box.top >= 0 &&
			box.top < window.innerHeight &&
			box.left >= 0 &&
			box.left < window.innerWidth
		);
	});
	(visible ?? targets[0])?.focus({ preventScroll: true });
}
