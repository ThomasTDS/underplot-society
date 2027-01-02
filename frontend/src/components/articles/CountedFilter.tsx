import Link from "next/link";
import type { ReactNode } from "react";
import type { FilterCount } from "@/lib/content-api";
import styles from "./articles.module.css";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The choices of "?area=a,b" (or "?platform="): slugs, each once; null when it is not a list of slugs. */
export function parseSlugs(value: string | string[] | undefined): string[] | null {
  if (value === undefined) return [];
  if (typeof value !== "string") return null;
  const slugs = value.split(",");
  return slugs.every((slug) => SLUG.test(slug)) ? [...new Set(slugs)] : null;
}

/**
 * The address of a choice: the list itself for none, "?area=" (or another name) for one
 * or more, in alphabetical order so a choice has one address (/articles?area=tecnologia,videogames).
 */
export function choicePath(base: string, name: string, slugs: readonly string[]): string {
  const sorted = [...new Set(slugs)].sort();
  return sorted.length === 0 ? base : `${base}?${name}=${sorted.join(",")}`;
}

/**
 * Plain links, so the filter works without JavaScript and each choice has its own
 * address. The choices add up, as the kinds of review do: each link turns its choice on
 * or off, and every choice on is the same as all of them. Each shows how many are out.
 */
export function CountedFilter({
  choices,
  total,
  current,
  path,
  labels,
  icon,
  label = (choice) => choice.name,
}: {
  choices: FilterCount[];
  /** How many are out in all: "All" counts them. */
  total: number;
  /** The choices on (slugs); empty for all of them. */
  current: readonly string[];
  /** The address of a choice of slugs (see choicePath). */
  path: (slugs: readonly string[]) => string;
  labels: { filter: string; all: string };
  /** A drawing beside each choice's name (not "All", as in the reviews' filter). */
  icon?: (slug: string) => ReactNode;
  /** How a choice's name shows: as given, or shorter ("PS2", with the full name on hover). */
  label?: (choice: FilterCount) => ReactNode;
}) {
  const toggled = (slug: string) => {
    const next = current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug];
    return choices.every((c) => next.includes(c.slug)) ? [] : next;
  };
  // Several on, each is the current item of the choice; one on, it is the page.
  const currentAttr: "page" | "true" = current.length === 1 ? "page" : "true";
  const options = [
    { key: "", href: path([]), name: labels.all, count: total, active: current.length === 0, attr: "page" as const },
    ...choices.map((choice) => ({
      key: choice.slug,
      href: path(toggled(choice.slug)),
      name: label(choice),
      count: choice.published,
      active: current.includes(choice.slug),
      attr: currentAttr,
    })),
  ];

  return (
    <nav aria-label={labels.filter}>
      <ul className={styles.filter}>
        {options.map((option) => (
          <li key={option.key}>
            <Link href={option.href} aria-current={option.active ? option.attr : undefined} className={styles.filterLink}>
              {option.key && icon?.(option.key)}
              <span>{option.name}</span> <span className={styles.filterCount}>{option.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
