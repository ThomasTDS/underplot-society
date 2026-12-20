import Link from "next/link";
import { Suspense } from "react";
import { NewsletterFooterLink } from "@/components/Newsletter";
import { links } from "@/content/pages/links";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import styles from "./SiteFooter.module.css";

/** reviews: whether to list the reviews (lib/features); left out until it says so. */
export function SiteFooter({ lang, messages, reviews }: { lang: Locale; messages: Messages; reviews?: Promise<boolean> }) {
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
              {reviews && (
                <Suspense fallback={null}>
                  <ReviewsFooterLink lang={lang} label={nav.reviews} reviews={reviews} />
                </Suspense>
              )}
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

async function ReviewsFooterLink({ lang, label, reviews }: { lang: Locale; label: string; reviews: Promise<boolean> }) {
  if (!(await reviews)) return null;
  return (
    <li>
      <Link href={`/${lang}/reviews`}>{label}</Link>
    </li>
  );
}
