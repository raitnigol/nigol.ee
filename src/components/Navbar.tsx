"use client";

import Image from "next/image";
import monogram from "../assets/nigol.png";
import { SiteSearch } from "./SiteSearch";
import { IntentLink } from "./IntentLink";
import { usePathname } from "next/navigation";

const pages = [
	{ href: "/", title: "Home", color: "text-orange-400" },
	{
		href: "/music",
		title: "$.pohhu¥",
		color: "pohhu-wordmark pohhu-wordmark--inline"
	},
	{
		href: "/physical-media",
		title: "Media Collection",
		color: "text-emerald-400 signature"
	},
	{
		href: "/digital-art",
		title: "Digital Art",
		color: "text-sky-300 signature"
	},
	{ href: "/blog", title: "Blog", color: "text-rose-300" }
];

export default function SiteHeader() {
	const pathname = usePathname();
	return (
		<header className="site-header" lang="en">
			<div className="site-shell site-header__inner">
				<IntentLink
					href="/"
					aria-label="nigol.ee home"
					className="site-logo focus-ring font-heading text-xl font-extrabold tracking-tighter text-white sm:text-2xl"
				>
					<Image
						src={monogram}
						alt=""
						width={38}
						height={38}
						loading="eager"
					/>
					<span>
						nigol<span className="text-blue-400">.ee</span>
					</span>
				</IntentLink>
				<nav className="site-nav primary-nav" aria-label="Primary">
					{pages.map(({ href, title, color }) => {
						const active =
							pathname === href ||
							(href === "/physical-media" &&
								(pathname === "/records" ||
									pathname?.startsWith("/records/"))) ||
							(href !== "/" && pathname?.startsWith(href + "/"));
						return (
							<IntentLink
								key={href}
								href={href}
								aria-current={active ? "page" : undefined}
								className={`site-nav__link focus-ring ${color}`}
							>
								{href === "/physical-media" ? (
									<>
										<span className="nav-wide">Media </span>
										Collection
									</>
								) : (
									title
								)}
							</IntentLink>
						);
					})}
				</nav>
				<SiteSearch />
			</div>
		</header>
	);
}
