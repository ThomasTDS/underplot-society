import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import { formatDateTime } from "@/i18n/format";
import type { UpcomingWalkthrough } from "@/lib/content-api";
import { CoverImage } from "@/components/articles/ArticleCard";
import { UpcomingRotator } from "@/components/articles/UpcomingRotator";
import articleStyles from "@/components/articles/articles.module.css";
import { Genres, WalkthroughStrip, type WalkthroughLabels } from "./WalkthroughCard";
import styles from "./walkthroughs.module.css";

/**
 * The walkthroughs' "coming soon" card, as the articles' one (greyed out, nothing to
 * click, several due at once take turns), with a red band across the other corner.
 */
export function WalkthroughComingSoon({
  items,
  lang,
  labels,
  upcomingLabels,
}: {
  items: UpcomingWalkthrough[];
  lang: Locale;
  labels: WalkthroughLabels;
  upcomingLabels: Messages["upcoming"];
}) {
  if (items.length === 0) return null;
  return (
    <section className={articleStyles.upcoming} aria-labelledby="walkthroughs-coming-soon" data-upcoming="walkthroughs">
      <h3 id="walkthroughs-coming-soon" className="visually-hidden">
        {labels.comingSoon}
      </h3>
      <UpcomingRotator labels={upcomingLabels}>
        {items.map((item, i) => (
          <article key={i} className={articleStyles.upcomingCard} data-kind="walkthrough">
            <div className={articleStyles.upcomingCoverBox}>
              <CoverImage cover={item.cover} className={articleStyles.upcomingCover} />
              <span className={`${articleStyles.ribbon} ${styles.ribbon}`} aria-hidden="true">
                {upcomingLabels.label}
              </span>
            </div>
            <WalkthroughStrip walkthrough={item} labels={labels} className={`${articleStyles.strip} ${articleStyles.upcomingStrip}`} />
            <h4 className={articleStyles.upcomingTitle}>{item.title}</h4>
            <p className={articleStyles.upcomingSummary}>{item.summary}</p>
            <p className={`${articleStyles.upcomingFoot} ${styles.upcomingFoot}`}>
              <Genres genres={item.genres} labels={labels} />
              <span>
                {upcomingLabels.release}:{" "}
                <time dateTime={item.publishedAt}>
                  {formatDateTime(item.publishedAt, lang)} ({upcomingLabels.timeZone})
                </time>
              </span>
            </p>
          </article>
        ))}
      </UpcomingRotator>
    </section>
  );
}
