import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArticleList, ArticlesUnavailable } from "@/components/articles/ArticleList";
import { Carousel } from "@/components/articles/Carousel";
import { ComingSoon } from "@/components/articles/ComingSoon";
import { PageViewCounter } from "@/components/PageViewCounter";
import { Thinking } from "@/components/thinking/Thinking";
import { Typed } from "@/components/typed/Typed";
import { SystemStatus } from "@/components/SystemStatus";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages, type Messages } from "@/i18n/dictionaries";
import { loadArticles, loadUpcoming } from "@/lib/content";
import { baseMetadata, pageAlternates, samePathInEveryLanguage, SITE_NAME } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";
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
      <section aria-labelledby="latest-articles">
        <div className={styles.headingRow}>
          <Typed as="h1" id="latest-articles" className={styles.title} text={messages.articles.latest} order={2} />
          <Link href={`/${lang}/articles`}>{messages.articles.all}</Link>
        </div>
        <Suspense fallback={<Thinking label={messages.articles.thinking} />}>
          <LatestArticles lang={lang} messages={messages} />
        </Suspense>
      </section>

      <Suspense fallback={null}>
        <SystemStatus labels={messages.status} />
      </Suspense>
    </div>
  );
}

/** Up to this many of the latest articles; more than fit on one row turn into a carousel. */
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
  } else if (soon.length === 0 && result.data.items.length <= 3) {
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
