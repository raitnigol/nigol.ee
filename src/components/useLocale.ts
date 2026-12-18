"use client";
import { usePathname } from "next/navigation";
import { localeFor } from "../lib/i18n";

export function useLocale() {
	return localeFor(usePathname());
}
