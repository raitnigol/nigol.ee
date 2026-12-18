"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// The route is available during prerendering and on soft navigation.
// Keep the document language correct without reading headers on static pages.
export function SiteDocument({
	children,
	className
}: {
	children: ReactNode;
	className: string;
}) {
	const et = usePathname() === "/et";
	return (
		<html
			lang={et ? "et" : "en"}
			data-scroll-behavior="smooth"
			className={className}
		>
			<body>
				<div className="site min-h-screen text-white">
					<a className="skip-link" href="#main-content">
						{et ? "Liigu sisu juurde" : "Skip to content"}
					</a>
					{children}
				</div>
			</body>
		</html>
	);
}
