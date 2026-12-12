import Link from "next/link";
import { Suspense } from "react";
import logo from "@/assets/logo.webp";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import { ThemeSwitcher } from "@/theme/ThemeSwitcher";
import { LanguageLinks, LanguageSwitcher } from "./LanguageSwitcher";
import { MainNav, MainNavLinks } from "./MainNav";
import styles from "./SiteHeader.module.css";

/** Tall on the home page, compact everywhere else (see SiteHeader.module.css). */
export function SiteHeader({ lang, messages }: { lang: Locale; messages: Messages }) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          {/* A plain <img>: the file is already sized for the header. No high fetch priority:
              it would paint the page before the fonts arrive, and the text would then jump. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logo.src}
            alt=""
            width={logo.width}
            height={logo.height}
            className={styles.logo}
          />
          <div>
            {/* The link's area covers the logo and the motto too. */}
            <Link href={`/${lang}`} className={styles.name}>
              Underplot Society
            </Link>
            {/* The motto stays in English in every language; screen readers must say so. */}
            <p className={styles.motto} lang="en">
              {messages.home.tagline}
            </p>
          </div>
        </div>
        <div className={styles.settings}>
          {/* Pages rendered at request time know their address only then; until it streams
              in, the same links show without the current-page marks. */}
          <Suspense fallback={<LanguageLinks current={lang} label={messages.language.label} pathname={null} />}>
            <LanguageSwitcher current={lang} label={messages.language.label} />
          </Suspense>
          <ThemeSwitcher labels={messages.theme} />
        </div>
        <Suspense fallback={<MainNavLinks lang={lang} labels={messages.nav} pathname={null} />}>
          <MainNav lang={lang} labels={messages.nav} />
        </Suspense>
      </div>
    </header>
  );
}
