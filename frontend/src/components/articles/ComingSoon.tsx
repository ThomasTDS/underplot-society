import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import { formatDateTime } from "@/i18n/format";
import type { Upcoming } from "@/lib/content-api";
import { ArticleNumber, CoverImage } from "./ArticleCard";
import { UpcomingRotator } from "./UpcomingRotator";
import styles from "./articles.module.css";

/**
 * The "coming soon" card beside the latest articles: the next scheduled article,
 * greyed out under a diagonal band, with its art, number, area, title, summary and
 * release time. Nothing in it is a link: the article cannot be opened before it is out.
 * Several articles due at the same time take turns in it (UpcomingRotator).
 */
export function ComingSoon({
  items,
  lang,
  labels,
  articleLabels,
}: {
  items: Upcoming[];
  lang: Locale;
  labels: Messages["upcoming"];
  articleLabels: Messages["articles"];
}) {
  if (items.length === 0) return null;
  return (
    <section className={styles.upcoming} aria-labelledby="coming-soon" data-upcoming>
      <h2 id="coming-soon" className="visually-hidden">
        {labels.label}
      </h2>
      <UpcomingRotator labels={labels}>
        {items.map((item, i) => (
          <UpcomingCard key={i} item={item} lang={lang} labels={labels} articleLabels={articleLabels} />
        ))}
      </UpcomingRotator>
    </section>
  );
}

function UpcomingCard({
  item,
  lang,
  labels,
  articleLabels,
}: {
  item: Upcoming;
  lang: Locale;
  labels: Messages["upcoming"];
  articleLabels: Messages["articles"];
}) {
  return (
    <article className={styles.upcomingCard}>
      <div className={styles.upcomingCoverBox}>
        {/* Nothing else here shows the art, so it keeps its alternative text. */}
        <CoverImage cover={item.cover} className={styles.upcomingCover} />
        <span className={styles.ribbon} aria-hidden="true">
          {labels.label}
        </span>
      </div>
      <p className={`${styles.strip} ${styles.upcomingStrip}`}>
        {item.number !== null && <ArticleNumber number={item.number} labels={articleLabels} />}
        {item.area && (
          <span>
            <span className="visually-hidden">{articleLabels.area}: </span>
            {item.area.name}
          </span>
        )}
      </p>
      <h3 className={styles.upcomingTitle}>{item.title}</h3>
      <p className={styles.upcomingSummary}>{item.summary}</p>
      <p className={styles.upcomingFoot}>
        {labels.release}:{" "}
        <time dateTime={item.publishedAt}>
          {formatDateTime(item.publishedAt, lang)} ({labels.timeZone})
        </time>
      </p>
    </article>
  );
}
