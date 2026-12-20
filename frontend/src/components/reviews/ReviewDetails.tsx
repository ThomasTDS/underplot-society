import type { ReviewCategory, ReviewDetails as Details } from "@/lib/content-api";
import walkthroughStyles from "@/components/walkthroughs/walkthroughs.module.css";
import type { ReviewLabels } from "./ReviewCard";

/**
 * The details at the top of a review, those of its category. Only the ones filled
 * in the panel show; with none at all, nothing does.
 */
export function ReviewDetails({ category, details, labels }: { category: ReviewCategory; details: Details; labels: ReviewLabels }) {
  const year = details.releaseYear === null ? null : String(details.releaseYear);
  const rows: [string, string | null][] =
    category === "games"
      ? [
          [labels.platform, details.platform],
          [labels.genres, details.genres.length > 0 ? details.genres.join(" · ") : null],
          [labels.developer, details.developer],
          [labels.publisher, details.publisher],
          [labels.releaseYear, year],
        ]
      : category === "cardgame"
        ? [
            [labels.cardGame, details.cardGame],
            [labels.cardSet, details.cardSet],
          ]
        : [
            [labels.rpgSystem, details.rpgSystem],
            [labels.bookPublisher, details.publisher],
            [labels.releaseYear, year],
          ];
  const filled = rows.filter((row): row is [string, string] => row[1] !== null);
  if (filled.length === 0) return null;

  return (
    <section className={walkthroughStyles.game} aria-labelledby="review-details" data-kind="review">
      {/* Named for screen readers; on screen the details speak for themselves. */}
      <h2 id="review-details" className="visually-hidden">
        {labels.details}
      </h2>
      <dl className={walkthroughStyles.gameList}>
        {filled.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
