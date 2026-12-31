import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import type { UpcomingWalkthrough } from "@/lib/content-api";
import { CoverImage } from "@/components/articles/ArticleCard";
import { UpcomingRotator } from "@/components/articles/UpcomingRotator";
import articleStyles from "@/components/articles/articles.module.css";
import { ReleaseTime } from "@/components/ReleaseTime";
import { WalkthroughStrip, type WalkthroughLabels } from "./WalkthroughCard";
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
  headingLevel = 3,
}: {
  items: UpcomingWalkthrough[];
  lang: Locale;
  labels: WalkthroughLabels;
  upcomingLabels: Messages["upcoming"];
  /** The hidden heading's level; each card's title is one below it. */
  headingLevel?: 2 | 3;
}) {
  if (items.length === 0) return null;
  const Heading = `h${headingLevel}` as const;
  const Title = `h${headingLevel + 1}` as "h3" | "h4";
  return (
    <section className={articleStyles.upcoming} aria-labelledby="walkthroughs-coming-soon" data-upcoming="walkthroughs">
      <Heading id="walkthroughs-coming-soon" className="visually-hidden">
        {labels.comingSoon}
      </Heading>
      <UpcomingRotator labels={upcomingLabels}>
        {items.map((item, i) => (
          <article key={i} className={articleStyles.upcomingCard} data-kind="walkthrough">
            <div className={articleStyles.upcomingCoverBox}>
              <CoverImage cover={item.cover} className={articleStyles.upcomingCover} />
              <span className={`${articleStyles.ribbon} ${styles.ribbon}`} aria-hidden="true">
                <span data-ribbon-word>{upcomingLabels.label}</span>
              </span>
            </div>
            <WalkthroughStrip walkthrough={item} labels={labels} className={`${articleStyles.strip} ${articleStyles.upcomingStrip}`} />
            <Title className={articleStyles.upcomingTitle}>{item.title}</Title>
            <p className={articleStyles.upcomingSummary}>{item.summary}</p>
            <p className={articleStyles.upcomingFoot}>
              {upcomingLabels.release}: <ReleaseTime iso={item.publishedAt} lang={lang} labels={upcomingLabels} />
            </p>
          </article>
        ))}
      </UpcomingRotator>
    </section>
  );
}
