import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import type { WalkthroughSummary } from "@/lib/content-api";
import { ArticleNumber, CoverImage } from "@/components/articles/ArticleCard";
import articleStyles from "@/components/articles/articles.module.css";
import styles from "./walkthroughs.module.css";

export type WalkthroughLabels = Messages["walkthroughs"] & { numberSign: string };

/**
 * A walkthrough in a list: the same sheet as an article's card, on its own paper,
 * with the platform where an article has its area, and the genres at the foot. The
 * "New" stamp is red and on the other corner, so the two are told apart at a glance.
 */
export function WalkthroughCard({
  walkthrough,
  lang,
  labels,
  headingLevel = 2,
  isNew = false,
}: {
  walkthrough: WalkthroughSummary;
  lang: Locale;
  labels: WalkthroughLabels;
  headingLevel?: 2 | 3;
  isNew?: boolean;
}) {
  const Heading = `h${headingLevel}` as const;

  return (
    <article className={articleStyles.card} data-kind="walkthrough">
      <CoverImage cover={walkthrough.cover} decorative className={articleStyles.cardCover} />
      <WalkthroughStrip walkthrough={walkthrough} labels={labels} className={articleStyles.strip} />
      <Heading className={articleStyles.cardTitle}>
        <Link href={`/${lang}/walkthroughs/${walkthrough.slug}`}>{walkthrough.title}</Link>
      </Heading>
      <p className={articleStyles.cardSummary}>{walkthrough.summary}</p>
      <p className={articleStyles.cardFoot}>
        <Genres genres={walkthrough.genres} labels={labels} />
        <span className={articleStyles.read} aria-hidden="true">
          {labels.read}
        </span>
      </p>
      {isNew && <span className={`${articleStyles.stamp} ${styles.stamp}`}>{labels.new}</span>}
    </article>
  );
}

/** Number and platform, as an article's card has number and area. */
export function WalkthroughStrip({
  walkthrough,
  labels,
  className,
}: {
  walkthrough: Pick<WalkthroughSummary, "number" | "platform">;
  labels: WalkthroughLabels;
  className: string;
}) {
  return (
    <p className={className}>
      {walkthrough.number !== null && <ArticleNumber number={walkthrough.number} labels={labels} />}
      {walkthrough.platform && (
        <span>
          <span className="visually-hidden">{labels.platform}: </span>
          {walkthrough.platform}
        </span>
      )}
    </p>
  );
}

/** "RPG · Adventure"; nothing when there are none. */
export function Genres({ genres, labels }: { genres: string[]; labels: WalkthroughLabels }) {
  if (genres.length === 0) return <span />;
  return (
    <span className={styles.genres}>
      <span className="visually-hidden">{labels.genres}: </span>
      {genres.join(" · ")}
    </span>
  );
}

/** The walkthroughs' labels, with the number sign the articles use ("Nº"). */
export function walkthroughLabels(messages: Messages): WalkthroughLabels {
  return { ...messages.walkthroughs, numberSign: messages.articles.numberSign };
}
