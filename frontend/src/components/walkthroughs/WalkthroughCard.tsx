import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import type { WalkthroughSummary } from "@/lib/content-api";
import { ArticleNumber, CoverImage } from "@/components/articles/ArticleCard";
import articleStyles from "@/components/articles/articles.module.css";
import { shortPlatform } from "@/lib/platforms";
import styles from "./walkthroughs.module.css";

export type WalkthroughLabels = Messages["walkthroughs"] & { numberSign: string };

/**
 * A walkthrough in a list: the same sheet as an article's card, on its own paper,
 * with the platform and the genres where an article has its area. The
 * "New" stamp is red and on the other corner, so the two are told apart at a glance.
 */
export function WalkthroughCard({
  walkthrough,
  lang,
  labels,
  headingLevel = 2,
  isNew = false,
  deferCover = false,
}: {
  walkthrough: WalkthroughSummary;
  lang: Locale;
  labels: WalkthroughLabels;
  headingLevel?: 2 | 3;
  isNew?: boolean;
  /** Far along a carousel: the cover waits until the card comes near (see Carousel). */
  deferCover?: boolean;
}) {
  const Heading = `h${headingLevel}` as const;

  return (
    <article className={articleStyles.card} data-kind="walkthrough">
      <CoverImage cover={walkthrough.cover} decorative className={articleStyles.cardCover} deferred={deferCover} />
      <WalkthroughStrip walkthrough={walkthrough} labels={labels} className={articleStyles.strip} />
      <div className={articleStyles.cardText}>
        <Heading className={articleStyles.cardTitle}>
          <Link href={`/${lang}/walkthroughs/${walkthrough.slug}`}>{walkthrough.title}</Link>
        </Heading>
        <p className={articleStyles.cardSummary}>{walkthrough.summary}</p>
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
 * Number, platform (short: "SNES", the full name on hover and for screen readers)
 * and genres, one to a cell: "Nº 002 | SNES | Ação | Plataforma".
 */
export function WalkthroughStrip({
  walkthrough,
  labels,
  className,
}: {
  walkthrough: Pick<WalkthroughSummary, "number" | "platform" | "genres">;
  labels: WalkthroughLabels;
  className: string;
}) {
  const short = walkthrough.platform ? shortPlatform(walkthrough.platform) : null;
  return (
    <p className={className}>
      {walkthrough.number !== null && <ArticleNumber number={walkthrough.number} labels={labels} />}
      {walkthrough.platform && (
        <span>
          <span className="visually-hidden">{labels.platform}: </span>
          {short === walkthrough.platform ? (
            short
          ) : (
            <abbr title={walkthrough.platform} aria-label={walkthrough.platform}>
              {short}
            </abbr>
          )}
        </span>
      )}
      {walkthrough.genres.map((genre, i) => (
        <span key={genre}>
          {i === 0 && <span className="visually-hidden">{labels.genres}: </span>}
          {genre}
        </span>
      ))}
    </p>
  );
}

/** The walkthroughs' labels, with the number sign the articles use ("Nº"). */
export function walkthroughLabels(messages: Messages): WalkthroughLabels {
  return { ...messages.walkthroughs, numberSign: messages.articles.numberSign };
}
