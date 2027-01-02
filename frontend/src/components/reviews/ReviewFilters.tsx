import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { withParams } from "@/lib/search";
import { sortCategories, type ReviewCategory, type ReviewCategoryCount } from "@/lib/content-api";
import articleStyles from "@/components/articles/articles.module.css";
import type { ReviewLabels } from "./ReviewCard";
import { ReviewIcon } from "./ReviewIcon";

/** A kind has a filter once a review of it is out or scheduled. */
export function listedCategories(counts: ReviewCategoryCount[]): ReviewCategoryCount[] {
  return counts.filter((c) => c.published > 0 || c.scheduled);
}

/**
 * The address of a choice of kinds: every review for none, a kind's own page for one
 * (/reviews/card-games), and "?category=" for more (/reviews?category=videogames,card-games).
 */
export function reviewsPath(lang: Locale, categories: readonly ReviewCategory[]): string {
  const sorted = sortCategories(categories);
  if (sorted.length === 0) return `/${lang}/reviews`;
  if (sorted.length === 1) return `/${lang}/reviews/${sorted[0]}`;
  return `/${lang}/reviews?category=${sorted.join(",")}`;
}

/**
 * Plain links, so the filter works without JavaScript and each choice has its own
 * address. The kinds add up: each link turns its kind on or off, and every listed kind
 * on is the same as all of them. Each shows how many reviews of its kind are out.
 */
export function ReviewFilters({
  counts,
  current,
  lang,
  labels,
  q,
}: {
  counts: ReviewCategoryCount[];
  /** The kinds on; empty for all of them. */
  current: readonly ReviewCategory[];
  lang: Locale;
  labels: ReviewLabels;
  /** The words searched for, kept as the kinds change. */
  q?: string;
}) {
  const listed = listedCategories(counts);
  const total = counts.reduce((sum, c) => sum + c.published, 0);
  const toggled = (category: ReviewCategory) => {
    const next = current.includes(category) ? current.filter((c) => c !== category) : [...current, category];
    return listed.every((c) => next.includes(c.category)) ? [] : next;
  };
  // One kind on is that kind's page; several on, each is the current item of the choice.
  const currentAttr: "page" | "true" = current.length === 1 ? "page" : "true";
  const options = [
    { key: "all", category: undefined, href: withParams(`/${lang}/reviews`, { q }), name: labels.all, count: total, active: current.length === 0, attr: "page" as const },
    ...listed.map((c) => ({
      key: c.category,
      category: c.category,
      href: withParams(reviewsPath(lang, toggled(c.category)), { q }),
      name: labels.categories[c.category],
      count: c.published,
      active: current.includes(c.category),
      attr: currentAttr,
    })),
  ];

  return (
    <nav aria-label={labels.filters}>
      <ul className={articleStyles.filter}>
        {options.map((option) => (
          <li key={option.key}>
            <Link
              href={option.href}
              aria-current={option.active ? option.attr : undefined}
              className={articleStyles.filterLink}
              data-category={option.key}
            >
              {option.category && <ReviewIcon category={option.category} />}
              <span>{option.name}</span>{" "}
              <span className={articleStyles.filterCount}>{option.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
