import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import type { ReviewSummary } from "@/lib/content-api";
import { ArticleNumber, CoverImage } from "@/components/articles/ArticleCard";
import articleStyles from "@/components/articles/articles.module.css";

export type ReviewLabels = Messages["reviews"] & { numberSign: string };

/** The reviews' labels, with the number sign the articles use ("Nº"). */
export function reviewLabels(messages: Messages): ReviewLabels {
  return { ...messages.reviews, numberSign: messages.articles.numberSign };
}

export function reviewPath(lang: Locale, review: Pick<ReviewSummary, "category" | "slug">): string {
  return `/${lang}/reviews/${review.category}/${review.slug}`;
}

/** A review in a list: the same sheet as an article's card, with the platform, card game or system where an article has its area. */
export function ReviewCard({
  review,
  lang,
  labels,
  headingLevel = 2,
  isNew = false,
}: {
  review: ReviewSummary;
  lang: Locale;
  labels: ReviewLabels;
  headingLevel?: 2 | 3;
  isNew?: boolean;
}) {
  const Heading = `h${headingLevel}` as const;

  return (
    <article className={articleStyles.card} data-kind="review">
      <CoverImage cover={review.cover} decorative className={articleStyles.cardCover} />
      <ReviewStrip review={review} labels={labels} className={articleStyles.strip} />
      <Heading className={articleStyles.cardTitle}>
        <Link href={reviewPath(lang, review)}>{review.title}</Link>
      </Heading>
      <p className={articleStyles.cardSummary}>{review.summary}</p>
      <p className={articleStyles.cardFoot}>
        <span />
        <span className={articleStyles.read} aria-hidden="true">
          {labels.read}
        </span>
      </p>
      {isNew && <span className={articleStyles.stamp}>{labels.new}</span>}
    </article>
  );
}

/** Number and label, one to a cell: "Nº 002 | PlayStation 5". */
export function ReviewStrip({
  review,
  labels,
  className,
}: {
  review: Pick<ReviewSummary, "number" | "label">;
  labels: ReviewLabels;
  className: string;
}) {
  if (review.number === null && !review.label) return null;
  return (
    <p className={className}>
      {review.number !== null && <ArticleNumber number={review.number} labels={labels} />}
      {review.label && <span>{review.label}</span>}
    </p>
  );
}
