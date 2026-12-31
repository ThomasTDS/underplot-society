import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import type { ArticleSummary } from "@/lib/content-api";
import { ArticleCard, EAGER_CAROUSEL_COVERS } from "./ArticleCard";
import styles from "./articles.module.css";

export function ArticleList({
  articles,
  lang,
  labels,
  headingLevel,
  stampNewest = false,
  carousel = false,
  upcoming,
}: {
  articles: ArticleSummary[];
  lang: Locale;
  labels: Messages["articles"];
  headingLevel?: 2 | 3;
  /** Stamp "New" on the first article if it came out in the last two weeks. */
  stampNewest?: boolean;
  /** One row that scrolls sideways (inside a Carousel) instead of a grid. */
  carousel?: boolean;
  /** The "coming soon" card, first in the grid (only on the whole list, unfiltered). */
  upcoming?: ReactNode;
}) {
  if (articles.length === 0 && !upcoming) {
    return <p className={styles.notice}>{labels.empty}</p>;
  }
  return (
    <>
      {articles.length === 0 && <p className={styles.notice}>{labels.empty}</p>}
      <ul className={carousel ? `${styles.list} ${styles.row}` : styles.list}>
        {upcoming && <li className={`${styles.item} ${styles.upcomingItem}`}>{upcoming}</li>}
        {articles.map((article, i) => (
          <li key={article.slug} className={styles.item}>
            <ArticleCard
              article={article}
              lang={lang}
              labels={labels}
              headingLevel={headingLevel}
              isNew={stampNewest && i === 0 && isRecent(article.publishedAt)}
              deferCover={carousel && i >= EAGER_CAROUSEL_COVERS}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;

function isRecent(publishedAt: string) {
  const age = Date.now() - new Date(publishedAt).getTime();
  return age >= 0 && age < TWO_WEEKS;
}

/** Said in text and announced to screen readers. */
export function ArticlesUnavailable({ labels }: { labels: Messages["articles"] }) {
  return (
    <p className={styles.notice} role="status" data-content="unavailable">
      {labels.unavailable}
    </p>
  );
}
