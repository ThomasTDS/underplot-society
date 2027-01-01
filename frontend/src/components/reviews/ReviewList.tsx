import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import type { ReviewSummary, UpcomingReview } from "@/lib/content-api";
import { EAGER_CAROUSEL_COVERS } from "@/components/articles/ArticleCard";
import articleStyles from "@/components/articles/articles.module.css";
import { ReviewCard, ReviewComingSoon, type ReviewLabels } from "./ReviewCard";

const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;

function isRecent(publishedAt: string) {
  const age = Date.now() - new Date(publishedAt).getTime();
  return age >= 0 && age < TWO_WEEKS;
}

/**
 * The same grid as the articles; the newest review gets the "New" stamp for two weeks,
 * and the next scheduled one, of any kind, opens the grid.
 */
export function ReviewList({
  reviews,
  upcoming,
  lang,
  labels,
  soon,
  headingLevel,
  carousel = false,
}: {
  reviews: ReviewSummary[];
  upcoming?: UpcomingReview | null;
  lang: Locale;
  labels: ReviewLabels;
  /** The "coming soon" card's words: the ribbon's "Em breve" and the release time. */
  soon: Messages["upcoming"];
  headingLevel?: 2 | 3;
  /** One row that scrolls sideways (inside a Carousel) instead of a grid. */
  carousel?: boolean;
}) {
  return (
    <>
      {reviews.length === 0 && <p className={articleStyles.notice}>{labels.empty}</p>}
      {(reviews.length > 0 || upcoming) && (
        <ul className={carousel ? `${articleStyles.list} ${articleStyles.row}` : articleStyles.list}>
          {upcoming && (
            <li className={`${articleStyles.item} ${articleStyles.upcomingItem}`}>
              <ReviewComingSoon review={upcoming} lang={lang} labels={{ ...labels, soon }} />
            </li>
          )}
          {reviews.map((review, i) => (
            <li key={review.slug} className={articleStyles.item}>
              <ReviewCard
                review={review}
                lang={lang}
                labels={labels}
                headingLevel={headingLevel}
                isNew={i === 0 && isRecent(review.publishedAt)}
                deferCover={carousel && i >= EAGER_CAROUSEL_COVERS}
              />
            </li>
          ))}
        </ul>
      )}
    </>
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
