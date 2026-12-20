import { Suspense } from "react";
import logo from "@/assets/logo.webp";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import { Typed } from "@/components/typed/Typed";
import { ThemeSwitcher } from "@/theme/ThemeSwitcher";
import { LanguageLinks, LanguageSwitcher } from "./LanguageSwitcher";
import { MainNav, MainNavLinks } from "./MainNav";
import styles from "./SiteHeader.module.css";

/** The same size on every page (see SiteHeader.module.css). */
/** reviews: whether to list the reviews section (lib/features); left out without it. */
export function SiteHeader({ lang, messages, reviews }: { lang: Locale; messages: Messages; reviews?: Promise<boolean> }) {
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
            <Typed href={`/${lang}`} className={styles.name} text="Underplot Society" scope="home" speed={50} />
            {/* The motto stays in English in every language; screen readers must say so. */}
            <Typed as="p" className={styles.motto} lang="en" text={messages.home.tagline} scope="home" order={1} />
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
          <MainNav lang={lang} labels={messages.nav} reviews={reviews} />
        </Suspense>
      </div>
    </header>
  );
}
