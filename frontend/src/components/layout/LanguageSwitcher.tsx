"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { getAlternates, subscribeAlternates, type Alternates } from "@/i18n/alternates";
import { htmlLang, LOCALE_COOKIE, localeNames, locales, type Locale } from "@/i18n/config";
import { localizedPath } from "@/i18n/paths";
import styles from "./SiteHeader.module.css";

/** What the closed menu shows. */
const localeCodes: Record<Locale, string> = { en: "EN", "pt-br": "BR", es: "ES" };

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Remembers a manual choice, so `/` and unprefixed links open in this language. */
function rememberLocale(locale: Locale) {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${ONE_YEAR}; samesite=lax${secure}`;
}

/**
 * A menu of plain links to the same page in each language. <details> opens and closes
 * it without JavaScript; with it, Esc and a click elsewhere close it too.
 * Each name is in its own language and marked with its own `lang`.
 */
type Props = { current: Locale; label: string };

export function LanguageSwitcher(props: Props) {
  // Pages whose address differs per language (articles) say where each language lives.
  const alternates = useSyncExternalStore(subscribeAlternates, getAlternates, () => null);
  // A page's alternates arrive after hydration, which keeps the server's attributes
  // even where the first client render differs (a page served under another page's
  // address, see AddressAlternates). A new key renders the links afresh.
  return (
    <LanguageLinks key={alternates ? "alternates" : "path"} {...props} pathname={usePathname()} alternates={alternates} />
  );
}

/** Without a pathname (while a request-time page streams in), links go to each home page. */
export function LanguageLinks({
  current,
  label,
  pathname,
  alternates = null,
}: Props & { pathname: string | null; alternates?: Alternates | null }) {
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !menu.current?.open) return;
      // Focus inside the menu would be lost with it: back to its button.
      if (menu.current.contains(document.activeElement)) menu.current.querySelector("summary")?.focus();
      menu.current.open = false;
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <nav aria-label={label}>
      <details ref={menu} className={styles.language}>
        <summary className={styles.languageButton}>
          <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.globe}>
            <circle cx="12" cy="12" r="8.5" />
            <path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5M12 3.5C9.6 5.8 8.4 8.6 8.4 12s1.2 6.2 3.6 8.5M5.2 7.5h13.6M5.2 16.5h13.6" />
          </svg>
          {localeCodes[current]}
          <span className="visually-hidden" lang={htmlLang[current]}>
            {" "}
            {localeNames[current]}
          </span>
        </summary>
        <ul className={styles.languageList}>
          {locales.map((locale) => (
            <li key={locale}>
              <a
                href={alternates?.[locale] ?? (pathname ? localizedPath(pathname, locale) : `/${locale}`)}
                hrefLang={htmlLang[locale]}
                lang={htmlLang[locale]}
                aria-current={locale === current ? "true" : undefined}
                onClick={() => rememberLocale(locale)}
              >
                {localeNames[locale]}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
