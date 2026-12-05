"use client";

import { useEffect } from "react";
import { setAlternates } from "@/i18n/alternates";
import { locales } from "@/i18n/config";
import { localizedPath } from "@/i18n/paths";

/**
 * Points the language switcher at the address in the browser, in each language.
 * For a page served under another page's address: the proxy answers a missing
 * article with the "not found" page, rendered at /{locale}/missing, so the switcher
 * would otherwise offer /{other}/missing. Renders nothing.
 */
export function AddressAlternates() {
  useEffect(() => {
    const path = window.location.pathname;
    setAlternates(Object.fromEntries(locales.map((locale) => [locale, localizedPath(path, locale)])));
    return () => setAlternates(null);
  }, []);
  return null;
}
