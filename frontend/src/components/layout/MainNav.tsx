"use client";

import Link from "next/link";
import { use } from "react";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import styles from "./SiteHeader.module.css";

/**
 * Only pages that exist are listed; each new section adds its link here. Home is
 * listed too, since not every reader knows the site's name links there.
 */
type Props = { lang: Locale; labels: Messages["nav"] };

/**
 * reviews: whether the reviews section is on (see lib/features), known only at
 * request time; until then, and without it, the link is left out.
 */
export function MainNav({ reviews, ...props }: Props & { reviews?: Promise<boolean> }) {
  const pathname = usePathname();
  return <MainNavLinks {...props} reviews={reviews ? use(reviews) : false} pathname={pathname} />;
}

/** Without a pathname (while a request-time page streams in), nothing is marked current. */
export function MainNavLinks({
  lang,
  labels,
  reviews = false,
  pathname: rawPathname,
}: Props & { reviews?: boolean; pathname: string | null }) {
  const pathname = rawPathname?.replace(/\/$/, "") ?? null;
  const home = `/${lang}`;
  const links = [
    { href: home, label: labels.home },
    { href: `/${lang}/articles`, label: labels.articles },
    { href: `/${lang}/walkthroughs`, label: labels.walkthroughs },
    ...(reviews ? [{ href: `/${lang}/reviews`, label: labels.reviews }] : []),
    { href: `/${lang}/about`, label: labels.about },
  ];

  // "page" on the page itself; "true" inside its section (an article under Articles).
  // Every page is under home, so home is marked on itself only.
  const current = (href: string) =>
    pathname === href ? "page" : href !== home && pathname?.startsWith(`${href}/`) ? "true" : undefined;

  return (
    <nav aria-label={labels.label} className={styles.nav}>
      <ul className={styles.navList}>
        {links.map(({ href, label }) => (
          <li key={href}>
            <Link href={href} aria-current={current(href)} className={styles.navLink}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
