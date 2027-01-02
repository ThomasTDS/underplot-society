import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import type { AreaFilterData } from "@/lib/content-api";
import styles from "./articles.module.css";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The areas of "?area=a,b": slugs, each once; null when it is not a list of slugs. */
export function parseAreas(value: string | string[] | undefined): string[] | null {
  if (value === undefined) return [];
  if (typeof value !== "string") return null;
  const slugs = value.split(",");
  return slugs.every((slug) => SLUG.test(slug)) ? [...new Set(slugs)] : null;
}

/**
 * The address of a choice of areas: every article for none, "?area=" for one or more,
 * in alphabetical order so a choice has one address (/articles?area=tecnologia,videogames).
 */
export function articlesPath(lang: Locale, areas: readonly string[]): string {
  const sorted = [...new Set(areas)].sort();
  return sorted.length === 0 ? `/${lang}/articles` : `/${lang}/articles?area=${sorted.join(",")}`;
}

/**
 * Plain links, so the filter works without JavaScript and each choice has its own
 * address. The areas add up, as the kinds of review do: each link turns its area on or
 * off, and every area on is the same as all of them. Each shows how many articles are out.
 */
export function AreaFilter({
  filter,
  current,
  lang,
  labels,
}: {
  filter: AreaFilterData;
  /** The areas on (slugs); empty for all of them. */
  current: readonly string[];
  lang: Locale;
  labels: Messages["articles"];
}) {
  const toggled = (slug: string) => {
    const next = current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug];
    return filter.areas.every((a) => next.includes(a.slug)) ? [] : next;
  };
  // Several on, each is the current item of the choice; one on, it is the page.
  const currentAttr: "page" | "true" = current.length === 1 ? "page" : "true";
  const options = [
    { key: "", href: articlesPath(lang, []), name: labels.allAreas, count: filter.published, active: current.length === 0, attr: "page" as const },
    ...filter.areas.map((area) => ({
      key: area.slug,
      href: articlesPath(lang, toggled(area.slug)),
      name: area.name,
      count: area.published,
      active: current.includes(area.slug),
      attr: currentAttr,
    })),
  ];

  return (
    <nav aria-label={labels.filterLabel}>
      <ul className={styles.filter}>
        {options.map((option) => (
          <li key={option.key}>
            <Link href={option.href} aria-current={option.active ? option.attr : undefined} className={styles.filterLink}>
              <span>{option.name}</span> <span className={styles.filterCount}>{option.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
