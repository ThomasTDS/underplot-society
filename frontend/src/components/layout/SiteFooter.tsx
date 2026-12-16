import Link from "next/link";
import { Suspense } from "react";
import { NewsletterFooterLink } from "@/components/Newsletter";
import { links } from "@/content/pages/links";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import styles from "./SiteFooter.module.css";

export function SiteFooter({ lang, messages }: { lang: Locale; messages: Messages }) {
  const { nav, footerNav } = messages;
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div>
          <p className={styles.name}>Underplot Society</p>
          <p className={styles.author}>T.T.Ravenstone</p>
        </div>
        <nav aria-label={footerNav.label} className={styles.columns}>
          <div>
            <h2 className={styles.heading}>{footerNav.explore}</h2>
            <ul className={styles.links}>
              <li>
                <Link href={`/${lang}/articles`}>{nav.articles}</Link>
              </li>
              <li>
                <Link href={`/${lang}/walkthroughs`}>{nav.walkthroughs}</Link>
              </li>
              <li>
                <Link href={`/${lang}/about`}>{nav.about}</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className={styles.heading}>{footerNav.legal}</h2>
            <ul className={styles.links}>
              <li>
                <Link href={`/${lang}/privacy`}>{footerNav.privacy}</Link>
              </li>
              <li>
                <Link href={`/${lang}/accessibility`}>{footerNav.accessibility}</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className={styles.heading}>{footerNav.follow}</h2>
            <ul className={styles.links}>
              <li>
                <a href={links.instagram}>Instagram</a>
              </li>
              <li>
                <a href={links.youtube}>YouTube</a>
              </li>
              <Suspense fallback={null}>
                <NewsletterFooterLink labels={messages.newsletter} />
              </Suspense>
            </ul>
          </div>
        </nav>
      </div>
    </footer>
  );
}
