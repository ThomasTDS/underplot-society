import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import { formatDate } from "@/i18n/format";
import type { ArticleSummary, Cover } from "@/lib/content-api";
import styles from "./articles.module.css";

/**
 * An article in a list. The whole card leads to the article (the title's link covers
 * it). Text from the API is rendered as text, never as HTML.
 */
export function ArticleCard({
  article,
  lang,
  labels,
  headingLevel = 2,
  isNew = false,
}: {
  article: ArticleSummary;
  lang: Locale;
  labels: Messages["articles"];
  headingLevel?: 2 | 3;
  isNew?: boolean;
}) {
  const Heading = `h${headingLevel}` as const;

  return (
    <article className={styles.card}>
      {/* In a card the picture repeats the title, so screen readers skip it. */}
      <CoverImage cover={article.cover} decorative className={styles.cardCover} />
      <p className={styles.strip}>
        {article.area && (
          <span>
            <span className="visually-hidden">{labels.area}: </span>
            {article.area.name}
          </span>
        )}
        <span>
          <span className="visually-hidden">{labels.published} </span>
          <time dateTime={article.publishedAt}>{formatDate(article.publishedAt, lang)}</time>
        </span>
      </p>
      <Heading className={styles.cardTitle}>
        <Link href={`/${lang}/articles/${article.slug}`}>{article.title}</Link>
      </Heading>
      <p className={styles.cardSummary}>{article.summary}</p>
      <span className={styles.read} aria-hidden="true">
        {labels.read}
      </span>
      {isNew && <span className={styles.stamp}>{labels.new}</span>}
    </article>
  );
}

/**
 * The article's cover art, cropped to 16:10. Without one, a hatched placeholder keeps
 * the same shape. A plain <img>: covers are already resized WebP files from the backend.
 */
export function CoverImage({
  cover,
  decorative = false,
  className,
}: {
  cover: Cover | null;
  decorative?: boolean;
  className?: string;
}) {
  return (
    <div className={`${styles.cover} ${className ?? ""}`}>
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cover.url}
          alt={decorative ? "" : cover.alt}
          width={cover.width}
          height={cover.height}
          loading="lazy"
          decoding="async"
        />
      )}
    </div>
  );
}

/** Area (a link to the list filtered by it) and publication date, on the article page. */
export function ArticleMeta({
  article,
  lang,
  labels,
}: {
  article: ArticleSummary;
  lang: Locale;
  labels: Messages["articles"];
}) {
  return (
    <p className={styles.meta}>
      {article.area && (
        <>
          <span className="visually-hidden">{labels.area}: </span>
          <Link href={`/${lang}/articles?area=${encodeURIComponent(article.area.slug)}`}>{article.area.name}</Link>
          <span aria-hidden="true"> · </span>
        </>
      )}
      <span className="visually-hidden">{labels.published} </span>
      <time dateTime={article.publishedAt}>{formatDate(article.publishedAt, lang)}</time>
    </p>
  );
}
