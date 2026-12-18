"use client";

import { localPath } from "../lib/i18n";
import { useLocale } from "./useLocale";
import Link from "next/link";
import { useState, type ComponentProps } from "react";

type Props = Pick<
	ComponentProps<typeof Link>,
	"children" | "className" | "aria-label" | "aria-current"
> & { href: string };

// Keep other pages' assets off the initial request path. Restore Next's
// normal prefetch when a visitor points at or focuses this destination.
export function IntentLink({ href: target, ...props }: Props) {
	const locale = useLocale();
	const href = localPath(target, locale);
	const [intent, setIntent] = useState<string>();
	return (
		<Link
			{...props}
			href={href}
			prefetch={intent === href ? null : false}
			onNavigate={() => {
				// A link back to the current page can drop the hash without a route change.
				if (
					href === localPath("/music", locale) &&
					location.pathname === href
				)
					window.scrollTo({ top: 0, behavior: "instant" });
			}}
			onPointerEnter={event => {
				if (event.pointerType !== "touch") setIntent(href);
			}}
			onFocus={() => setIntent(href)}
		/>
	);
}
