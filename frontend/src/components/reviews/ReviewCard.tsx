import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import { formatReleaseEntry } from "@/i18n/format";
import type { Fact, ReviewCategory, ReviewFacts, ReviewSummary, UpcomingReview } from "@/lib/content-api";
import { ArticleNumber, CoverImage, FactList } from "@/components/articles/ArticleCard";
import { ReleaseTime } from "@/components/ReleaseTime";
import articleStyles from "@/components/articles/articles.module.css";
import styles from "./reviews.module.css";

export type ReviewLabels = Messages["reviews"] & { numberSign: string };

/** The reviews' labels, with the number sign the articles use ("Nº"). */
export function reviewLabels(messages: Messages): ReviewLabels {
  return { ...messages.reviews, numberSign: messages.articles.numberSign };
}

export function reviewPath(lang: Locale, review: Pick<ReviewSummary, "category" | "slug">): string {
  return `/${lang}/reviews/${review.category}/${review.slug}`;
}

type Entry = keyof ReviewFacts | "publishingHouse";

/** The full fact sheet of each kind, in the order the review page shows it. */
const FULL: Record<ReviewCategory, Entry[]> = {
  videogames: ["game", "platform", "genre", "release", "developer", "publisher"],
  "card-games": ["game", "product", "format", "release", "developer", "publishingHouse"],
  "tabletop-rpg": ["game", "product", "release", "developer", "publishingHouse"],
};

/** The three lines a card shows; one left empty is left out, not replaced. */
const CARD: Record<ReviewCategory, Entry[]> = {
  videogames: ["game", "platform", "release"],
  "card-games": ["game", "product", "release"],
  "tabletop-rpg": ["game", "product", "release"],
};

/**
 * The fact sheet's filled entries, labelled in the page's language. "Publisher" of a
 * card game or RPG is its publishing house, with its own label.
 */
export function reviewFacts(
  review: Pick<ReviewSummary, "category" | "facts">,
  lang: Locale,
  labels: ReviewLabels,
  which: "card" | "full",
): Fact[] {
  return (which === "card" ? CARD : FULL)[review.category].flatMap((entry) => {
    const value = review.facts[entry === "publishingHouse" ? "publisher" : entry];
    if (!value) return [];
    return [{ label: labels.labels[entry], value: entry === "release" ? formatReleaseEntry(value, lang) : value }];
  });
}

/**
 * A review in a list: the same sheet as an article's card, with three lines of the
 * fact sheet and the verdict where an article has its summary. The "New" stamp is sky
 * blue.
 */
export function ReviewCard({
  review,
  lang,
  labels,
  headingLevel = 2,
  isNew = false,
  deferCover = false,
}: {
  review: ReviewSummary;
  lang: Locale;
  labels: ReviewLabels;
  headingLevel?: 2 | 3;
  isNew?: boolean;
  /** Far along a carousel: the cover waits until the card comes near (see Carousel). */
  deferCover?: boolean;
}) {
  const Heading = `h${headingLevel}` as const;

  return (
    <article className={articleStyles.card} data-kind="review">
      <CoverImage cover={review.cover} decorative className={articleStyles.cardCover} deferred={deferCover} />
      <ReviewStrip review={review} labels={labels} className={articleStyles.strip} />
      <div className={articleStyles.cardText}>
        <Heading className={articleStyles.cardTitle}>
          <Link href={reviewPath(lang, review)}>{review.title}</Link>
        </Heading>
        <div className={styles.cardBody}>
          <FactList facts={reviewFacts(review, lang, labels, "card")} className={styles.cardFacts} />
          <Verdict text={review.verdict} labels={labels} />
        </div>
      </div>
      <p className={articleStyles.cardFoot}>
        <span />
        <span className={articleStyles.read} aria-hidden="true">
          {labels.read}
        </span>
      </p>
      {isNew && <span className={`${articleStyles.stamp} ${styles.stamp}`}>{labels.new}</span>}
    </article>
  );
}

/**
 * The next scheduled review, of any kind: greyed out, nothing to click and no date, as
 * the other "coming soon" cards, with a sky blue band and the time it comes out. Its
 * summary takes the verdict's place, which is not out yet.
 */
export function ReviewComingSoon({ review, lang, labels }: { review: UpcomingReview; lang: Locale; labels: ReviewLabels & { soon: Messages["upcoming"] } }) {
  return (
    <article className={`${articleStyles.upcomingCard} ${styles.upcoming}`} data-kind="review" aria-labelledby="review-coming-soon">
      <div className={articleStyles.upcomingCoverBox}>
        <CoverImage cover={review.cover} className={articleStyles.upcomingCover} />
        <span className={`${articleStyles.ribbon} ${styles.ribbon}`} aria-hidden="true">
          <span data-ribbon-word>{labels.soon.label}</span>
        </span>
      </div>
      <ReviewStrip review={review} labels={labels} className={`${articleStyles.strip} ${articleStyles.upcomingStrip}`} />
      <h3 id="review-coming-soon" className={articleStyles.upcomingTitle}>
        <span className="visually-hidden">{labels.comingSoon}: </span>
        {review.title}
      </h3>
      <FactList facts={reviewFacts(review, lang, labels, "card")} className={styles.cardFacts} />
      <p className={articleStyles.upcomingSummary}>{review.summary}</p>
      <p className={articleStyles.upcomingFoot}>
        {labels.soon.release}: <ReleaseTime iso={review.publishedAt} lang={lang} labels={labels.soon} />
      </p>
    </article>
  );
}

/** The verdict in one sentence, with the gold rule beside it. */
export function Verdict({ text, labels, className }: { text: string; labels: ReviewLabels; className?: string }) {
  return (
    <p className={`${styles.verdict} ${className ?? ""}`}>
      <span className="visually-hidden">{labels.verdict}: </span>
      {text}
    </p>
  );
}

/** Number and kind, one to a cell: "Nº 002 | Cardgame". */
export function ReviewStrip({
  review,
  labels,
  className,
}: {
  review: Pick<ReviewSummary, "number" | "category">;
  labels: ReviewLabels;
  className: string;
}) {
  return (
    <p className={className}>
      {review.number !== null && <ArticleNumber number={review.number} labels={labels} />}
      <span>
        <span className="visually-hidden">{labels.kind}: </span>
        {labels.categories[review.category]}
      </span>
    </p>
  );
}
