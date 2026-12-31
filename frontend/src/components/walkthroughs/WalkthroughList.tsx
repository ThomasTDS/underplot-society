import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { WalkthroughSummary } from "@/lib/content-api";
import { EAGER_CAROUSEL_COVERS } from "@/components/articles/ArticleCard";
import articleStyles from "@/components/articles/articles.module.css";
import { WalkthroughCard, type WalkthroughLabels } from "./WalkthroughCard";

const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;

function isRecent(publishedAt: string) {
  const age = Date.now() - new Date(publishedAt).getTime();
  return age >= 0 && age < TWO_WEEKS;
}

/** The same grid (or carousel row) as the articles. */
export function WalkthroughList({
  walkthroughs,
  lang,
  labels,
  headingLevel,
  stampNewest = false,
  carousel = false,
  upcoming,
}: {
  walkthroughs: WalkthroughSummary[];
  lang: Locale;
  labels: WalkthroughLabels;
  headingLevel?: 2 | 3;
  /** Stamp "New" on the first walkthrough if it came out in the last two weeks. */
  stampNewest?: boolean;
  carousel?: boolean;
  /** The "coming soon" card, first in the grid (only on the whole list, unfiltered). */
  upcoming?: ReactNode;
}) {
  if (walkthroughs.length === 0 && !upcoming) {
    return <p className={articleStyles.notice}>{labels.empty}</p>;
  }
  return (
    <>
      {walkthroughs.length === 0 && <p className={articleStyles.notice}>{labels.empty}</p>}
      <ul className={carousel ? `${articleStyles.list} ${articleStyles.row}` : articleStyles.list}>
        {upcoming && <li className={`${articleStyles.item} ${articleStyles.upcomingItem}`}>{upcoming}</li>}
        {walkthroughs.map((walkthrough, i) => (
          <li key={walkthrough.slug} className={articleStyles.item}>
            <WalkthroughCard
              walkthrough={walkthrough}
              lang={lang}
              labels={labels}
              headingLevel={headingLevel}
              isNew={stampNewest && i === 0 && isRecent(walkthrough.publishedAt)}
              deferCover={carousel && i >= EAGER_CAROUSEL_COVERS}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

/** Said in text and announced to screen readers. */
export function WalkthroughsUnavailable({ labels }: { labels: WalkthroughLabels }) {
  return (
    <p className={articleStyles.notice} role="status" data-content="unavailable">
      {labels.unavailable}
    </p>
  );
}
