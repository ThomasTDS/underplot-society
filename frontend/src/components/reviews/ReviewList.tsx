import type { Locale } from "@/i18n/config";
import type { ReviewSummary } from "@/lib/content-api";
import articleStyles from "@/components/articles/articles.module.css";
import { ReviewCard, type ReviewLabels } from "./ReviewCard";

const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;

function isRecent(publishedAt: string) {
  const age = Date.now() - new Date(publishedAt).getTime();
  return age >= 0 && age < TWO_WEEKS;
}

/** The same grid as the articles; the newest review gets the "New" stamp for two weeks. */
export function ReviewList({ reviews, lang, labels }: { reviews: ReviewSummary[]; lang: Locale; labels: ReviewLabels }) {
  if (reviews.length === 0) {
    return <p className={articleStyles.notice}>{labels.empty}</p>;
  }
  return (
    <ul className={articleStyles.list}>
      {reviews.map((review, i) => (
        <li key={review.slug} className={articleStyles.item}>
          <ReviewCard review={review} lang={lang} labels={labels} isNew={i === 0 && isRecent(review.publishedAt)} />
        </li>
      ))}
    </ul>
  );
}

/** Said in text and announced to screen readers. */
export function ReviewsUnavailable({ labels }: { labels: ReviewLabels }) {
  return (
    <p className={articleStyles.notice} role="status" data-content="unavailable">
      {labels.unavailable}
    </p>
  );
}
