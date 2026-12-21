import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { ReviewCategory, ReviewCategoryCount } from "@/lib/content-api";
import articleStyles from "@/components/articles/articles.module.css";
import type { ReviewLabels } from "./ReviewCard";
import { ReviewIcon } from "./ReviewIcon";
import styles from "./reviews.module.css";

/** A kind has a filter once a review of it is out or scheduled. */
export function listedCategories(counts: ReviewCategoryCount[]): ReviewCategoryCount[] {
  return counts.filter((c) => c.published > 0 || c.scheduled);
}

/**
 * Plain links, so the filter works without JavaScript and each kind has its own
 * address (/reviews/card-games). Each shows how many reviews of its kind are out.
 */
export function ReviewFilters({
  counts,
  current,
  lang,
  labels,
}: {
  counts: ReviewCategoryCount[];
  current: ReviewCategory | undefined;
  lang: Locale;
  labels: ReviewLabels;
}) {
  const listed = listedCategories(counts);
  const total = counts.reduce((sum, c) => sum + c.published, 0);
  const options = [
    { key: "all", category: undefined, href: `/${lang}/reviews`, name: labels.all, count: total, active: current === undefined },
    ...listed.map((c) => ({
      key: c.category,
      category: c.category,
      href: `/${lang}/reviews/${c.category}`,
      name: labels.categories[c.category],
      count: c.published,
      active: c.category === current,
    })),
  ];

  return (
    <nav aria-label={labels.filters}>
      <ul className={articleStyles.filter}>
        {options.map((option) => (
          <li key={option.key}>
            <Link
              href={option.href}
              aria-current={option.active ? "page" : undefined}
              className={`${articleStyles.filterLink} ${styles.filterLink}`}
              data-category={option.key}
            >
              {option.category && <ReviewIcon category={option.category} />}
              <span>{option.name}</span>{" "}
              <span className={styles.filterCount}>{option.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
