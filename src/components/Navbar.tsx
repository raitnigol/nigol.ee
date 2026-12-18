"use client";

import { WinterMark } from "./WinterMark";
import Image from "next/image";
import monogram from "../assets/nigol.png";
import { SiteSearch } from "./SiteSearch";
import { IntentLink } from "./IntentLink";
import { usePathname } from "next/navigation";

import { translator, basePath } from "../lib/i18n";
import { useLocale } from "./useLocale";
import { LanguageSwitch } from "./LanguageSwitch";

export default function SiteHeader() {
	const locale = useLocale();
	const t = translator(locale);
	const pages = [
		{ href: "/", title: t("Home", "Avaleht"), color: "text-orange-400" },
		{
			href: "/music",
			title: "$.pohhu¥",
			color: "pohhu-wordmark pohhu-wordmark--inline"
		},
		{
			href: "/physical-media",
			title: t("Media Collection", "Plaadikogu"),
			color: "text-emerald-400 signature"
		},
		{
			href: "/digital-art",
			title: t("Digital Art", "Digikunst"),
			color: "text-sky-300 signature"
		},
		{ href: "/blog", title: t("Blog", "Blogi"), color: "text-rose-300" }
	];

	const pathname = basePath(usePathname() ?? "/");
	return (
		<header className="site-header" lang={locale}>
			<div className="site-shell site-header__inner">
				<IntentLink
					href="/"
					aria-label={t("nigol.ee home", "nigol.ee avaleht")}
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
						nigol
						<span className="text-blue-400 relative">
							<WinterMark />
							.ee
						</span>
					</span>
				</IntentLink>
				<nav
					className="site-nav primary-nav"
					aria-label={t("Primary", "Peamenüü")}
				>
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
								{href === "/physical-media" &&
								locale === "en" ? (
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
				<div className="site-tools">
					<SiteSearch />
					<LanguageSwitch />
				</div>
			</div>
		</header>
	);
}
