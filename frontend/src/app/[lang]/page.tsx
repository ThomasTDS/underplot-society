import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArticleList, ArticlesUnavailable } from "@/components/articles/ArticleList";
import { Carousel } from "@/components/articles/Carousel";
import { ComingSoon } from "@/components/articles/ComingSoon";
import { PageViewCounter } from "@/components/PageViewCounter";
import { StructuredData } from "@/components/StructuredData";
import { Thinking } from "@/components/thinking/Thinking";
import { Typed } from "@/components/typed/Typed";
import { SystemStatus } from "@/components/SystemStatus";
import { walkthroughLabels } from "@/components/walkthroughs/WalkthroughCard";
import { WalkthroughComingSoon } from "@/components/walkthroughs/WalkthroughComingSoon";
import { WalkthroughList, WalkthroughsUnavailable } from "@/components/walkthroughs/WalkthroughList";
import { ReviewComingSoon, reviewLabels } from "@/components/reviews/ReviewCard";
import { ReviewList, ReviewsUnavailable } from "@/components/reviews/ReviewList";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages, type Messages } from "@/i18n/dictionaries";
import { loadArticles, loadReviews, loadUpcoming, loadUpcomingReview, loadUpcomingWalkthroughs, loadWalkthroughs } from "@/lib/content";
import { reviewsEnabled } from "@/lib/features";
import { baseMetadata, pageAlternates, samePathInEveryLanguage, SITE_NAME } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";
import { websiteData } from "@/seo/structured-data";
import articleStyles from "@/components/articles/articles.module.css";
import styles from "./page.module.css";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const site = await getSiteConfig();
  const base = baseMetadata(site, lang, getMessages(lang).home.tagline);

  return {
    ...base,
    title: { absolute: `${SITE_NAME}: ${getMessages(lang).home.tagline}` },
    // x-default: "/" picks the reader's language.
    alternates: pageAlternates(site, `/${lang}`, samePathInEveryLanguage(""), "/"),
    openGraph: { ...base.openGraph, url: `/${lang}` },
  };
}

/** Request time: the site URL is read when the page is served. */
async function WebsiteData({ lang }: { lang: Locale }) {
  return <StructuredData data={websiteData(await getSiteConfig(), lang)} />;
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) {
    notFound();
  }

  const messages = getMessages(lang);

  return (
    // data-home: the header shows in full size on this page (SiteHeader.module.css).
    <div className={styles.main} data-home>
      <PageViewCounter path={`/${lang}`} />
      <Suspense fallback={null}>
        <WebsiteData lang={lang} />
      </Suspense>
      <section aria-labelledby="latest-articles">
        <div className={styles.headingRow}>
          <Typed as="h1" id="latest-articles" className={styles.title} text={messages.articles.latest} order={2} />
          <Link href={`/${lang}/articles`}>{messages.articles.all}</Link>
        </div>
        <Suspense fallback={<Thinking label={messages.articles.thinking} />}>
          <LatestArticles lang={lang} messages={messages} />
        </Suspense>
      </section>

      {/* Below the articles; the whole section waits for its content, since it
          is left out while there is no walkthrough, published or coming. */}
      <Suspense fallback={null}>
        <LatestWalkthroughs lang={lang} messages={messages} />
      </Suspense>

      {/* Below the walkthroughs, by the same rule. */}
      <Suspense fallback={null}>
        <LatestReviews lang={lang} messages={messages} />
      </Suspense>

      <Suspense fallback={null}>
        <SystemStatus labels={messages.status} />
      </Suspense>
    </div>
  );
}

/** Up to this many of the latest articles. Two or more are a carousel: side by side on a phone, arrows hidden while they all fit. */
const LATEST = 9;

async function LatestArticles({ lang, messages }: { lang: Locale; messages: Messages }) {
  await connection();
  const labels = messages.articles;
  const [result, upcoming] = await Promise.all([loadArticles(lang, { perPage: LATEST }), loadUpcoming(lang)]);
  // A failed "coming soon" only hides the card; the articles still show.
  const soon = upcoming.kind === "ok" ? upcoming.data : [];

  // Beside the "coming soon" card the articles are always a carousel (two to a screen,
  // arrows hidden when they all fit): both columns then end with a row of arrows, so
  // the card can take exactly the height of the articles' cards.
  let latest;
  if (result.kind !== "ok") {
    latest = <ArticlesUnavailable labels={labels} />;
  } else if (soon.length === 0 && result.data.items.length <= 1) {
    // The newest article gets the "New" stamp for its first two weeks.
    latest = <ArticleList articles={result.data.items} lang={lang} labels={labels} stampNewest />;
  } else {
    latest = (
      <Carousel previous={labels.carouselPrevious} next={labels.carouselNext}>
        <ArticleList articles={result.data.items} lang={lang} labels={labels} stampNewest carousel />
      </Carousel>
    );
  }

  if (soon.length === 0) return latest;
  return (
    <div className={articleStyles.withUpcoming}>
      <ComingSoon items={soon} lang={lang} labels={messages.upcoming} articleLabels={labels} />
      <div>{latest}</div>
    </div>
  );
}

/**
 * The latest walkthroughs, laid out as the latest articles (same carousel and "coming
 * soon" card rules). Nothing at all while none is published or scheduled.
 */
async function LatestWalkthroughs({ lang, messages }: { lang: Locale; messages: Messages }) {
  await connection();
  const labels = walkthroughLabels(messages);
  const [result, upcoming] = await Promise.all([loadWalkthroughs(lang, { perPage: LATEST }), loadUpcomingWalkthroughs(lang)]);
  const soon = upcoming.kind === "ok" ? upcoming.data : [];
  if (result.kind === "ok" && result.data.items.length === 0 && soon.length === 0) return null;

  let latest;
  if (result.kind !== "ok") {
    latest = <WalkthroughsUnavailable labels={labels} />;
  } else if (soon.length === 0 && result.data.items.length <= 1) {
    latest = <WalkthroughList walkthroughs={result.data.items} lang={lang} labels={labels} headingLevel={3} stampNewest />;
  } else {
    latest = (
      <Carousel previous={labels.carouselPrevious} next={labels.carouselNext}>
        <WalkthroughList walkthroughs={result.data.items} lang={lang} labels={labels} headingLevel={3} stampNewest carousel />
      </Carousel>
    );
  }

  return (
    <section aria-labelledby="latest-walkthroughs" data-section="walkthroughs">
      <div className={styles.headingRow}>
        <h2 id="latest-walkthroughs" className={styles.title}>
          {labels.latest}
        </h2>
        <Link href={`/${lang}/walkthroughs`}>{labels.all}</Link>
      </div>
      {soon.length === 0 ? (
        latest
      ) : (
        <div className={articleStyles.withUpcoming}>
          <WalkthroughComingSoon items={soon} lang={lang} labels={labels} upcomingLabels={messages.upcoming} />
          <div>{latest}</div>
        </div>
      )}
    </section>
  );
}

/**
 * The latest reviews, laid out as the walkthroughs, with the next scheduled review (of
 * any kind, no date) beside them. Nothing at all while the section is off, or none is
 * published or scheduled.
 */
async function LatestReviews({ lang, messages }: { lang: Locale; messages: Messages }) {
  if (!(await reviewsEnabled())) return null;
  const labels = reviewLabels(messages);
  const [result, upcoming] = await Promise.all([loadReviews(lang, { perPage: LATEST }), loadUpcomingReview(lang)]);
  const soon = upcoming.kind === "ok" ? upcoming.data : null;
  if (result.kind === "ok" && result.data.items.length === 0 && !soon) return null;

  let latest;
  if (result.kind !== "ok") {
    latest = <ReviewsUnavailable labels={labels} />;
  } else if (!soon && result.data.items.length <= 1) {
    latest = <ReviewList reviews={result.data.items} lang={lang} labels={labels} soon={messages.upcoming.label} headingLevel={3} />;
  } else {
    latest = (
      <Carousel previous={labels.carouselPrevious} next={labels.carouselNext}>
        <ReviewList reviews={result.data.items} lang={lang} labels={labels} soon={messages.upcoming.label} headingLevel={3} carousel />
      </Carousel>
    );
  }

  return (
    <section aria-labelledby="latest-reviews" data-section="reviews">
      <div className={styles.headingRow}>
        <h2 id="latest-reviews" className={styles.title}>
          {labels.latest}
        </h2>
        <Link href={`/${lang}/reviews`}>{labels.allLink}</Link>
      </div>
      {soon ? (
        <div className={articleStyles.withUpcoming}>
          <section className={articleStyles.upcoming} data-upcoming="reviews" aria-label={labels.comingSoon}>
            <div className={articleStyles.upcomingSlide}>
              <ReviewComingSoon review={soon} lang={lang} labels={{ ...labels, soon: messages.upcoming.label }} />
            </div>
            {/* The row of arrows the carousel beside it has, empty: the card ends where its cards end. */}
            <div className={articleStyles.upcomingControls} aria-hidden="true" />
          </section>
          <div>{latest}</div>
        </div>
      ) : (
        latest
      )}
    </section>
  );
}
