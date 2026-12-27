import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import { formatDate } from "@/i18n/format";
import type { ArticleSummary, Cover, Fact } from "@/lib/content-api";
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
        {article.number !== null && <ArticleNumber number={article.number} labels={labels} />}
        {article.area && (
          <span>
            <span className="visually-hidden">{labels.area}: </span>
            {article.area.name}
          </span>
        )}
      </p>
      <Heading className={styles.cardTitle}>
        <Link href={`/${lang}/articles/${article.slug}`}>{article.title}</Link>
      </Heading>
      <p className={styles.cardSummary}>{article.summary}</p>
      <p className={styles.cardFoot}>
        <span>
          <span className="visually-hidden">{labels.published} </span>
          <time dateTime={article.publishedAt}>{formatDate(article.publishedAt, lang)}</time>
        </span>
        <span className={styles.read} aria-hidden="true">
          {labels.read}
        </span>
      </p>
      {isNew && <span className={styles.stamp}>{labels.new}</span>}
    </article>
  );
}

/** "Nº 003": the sign is shown, the words are read ("Article number 003"). */
export function ArticleNumber({ number, labels }: { number: number; labels: { number: string; numberSign: string } }) {
  return (
    <span className={styles.number}>
      <span className="visually-hidden">{labels.number} </span>
      <span aria-hidden="true">{labels.numberSign} </span>
      {String(number).padStart(3, "0")}
    </span>
  );
}

/** The fact sheet as a definition list: "Game: Monster Rancher". */
export function FactList({ facts, className }: { facts: Fact[]; className?: string }) {
  return (
    <dl className={`${styles.facts} ${className ?? ""}`}>
      {facts.map((fact, index) => (
        <div key={index}>
          <dt>{fact.label}</dt>
          <dd>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** How wide a cover shows on a card: the full width on a phone, about 360px beside others. */
export const CARD_COVER_SIZES = "(max-width: 700px) 100vw, 360px";

/** How wide a cover shows at the top of its page: the full width, then a 38.75rem column. */
export const OPENING_COVER_SIZES = "(max-width: 900px) 100vw, 620px";

/**
 * The article's cover art, cropped to 16:10. Without one, a hatched placeholder keeps
 * the same shape. A plain <img>: covers are already resized WebP files from the backend,
 * with smaller copies the browser picks from by `sizes` (a phone or a card downloads
 * far less than the full image).
 */
export function CoverImage({
  cover,
  decorative = false,
  className,
  sizes = CARD_COVER_SIZES,
}: {
  cover: Cover | null;
  decorative?: boolean;
  className?: string;
  sizes?: string;
}) {
  const srcSet = cover?.variants?.length
    ? [...cover.variants, cover].map((image) => `${image.url} ${image.width}w`).join(", ")
    : undefined;
  return (
    <div className={`${styles.cover} ${className ?? ""}`}>
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cover.url}
          srcSet={srcSet}
          sizes={srcSet ? sizes : undefined}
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

/** Publication date, on the article page. */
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
      {labels.published}{" "}
      <time dateTime={article.publishedAt}>{formatDate(article.publishedAt, lang)}</time>
    </p>
  );
}

/** Number and area (a link to the list filtered by it), above the article's title. */
export function ArticleTag({ article, lang, labels }: { article: ArticleSummary; lang: Locale; labels: Messages["articles"] }) {
  if (article.number === null && !article.area) return null;
  return (
    <p className={styles.tag}>
      {article.number !== null && <ArticleNumber number={article.number} labels={labels} />}
      {article.area && (
        <span>
          <span className="visually-hidden">{labels.area}: </span>
          <Link href={`/${lang}/articles?area=${encodeURIComponent(article.area.slug)}`}>{article.area.name}</Link>
        </span>
      )}
    </p>
  );
}
