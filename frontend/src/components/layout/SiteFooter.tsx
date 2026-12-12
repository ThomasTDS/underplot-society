import Link from "next/link";
import { Suspense } from "react";
import { NewsletterFooterColumn } from "@/components/Newsletter";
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
          <Suspense fallback={null}>
            <NewsletterFooterColumn
              heading={footerNav.follow}
              labels={messages.newsletter}
              headingClass={styles.heading}
              listClass={styles.links}
            />
          </Suspense>
        </nav>
      </div>
    </footer>
  );
}
