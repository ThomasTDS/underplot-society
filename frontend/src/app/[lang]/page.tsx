import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArticleList, ArticlesUnavailable } from "@/components/articles/ArticleList";
import { PageViewCounter } from "@/components/PageViewCounter";
import { Typed } from "@/components/typed/Typed";
import { ApiStatus, ApiStatusPending, type ApiStatusLabels } from "@/components/ApiStatus";
import { getApiStatus } from "@/lib/api-status";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages, type Messages } from "@/i18n/dictionaries";
import { loadArticles } from "@/lib/content";
import { baseMetadata, pageAlternates, samePathInEveryLanguage, SITE_NAME } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";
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
        <Suspense fallback={<p>{messages.articles.loading}</p>}>
          <LatestArticles lang={lang} labels={messages.articles} />
        </Suspense>
      </section>

      <section aria-labelledby="system-status">
        <h2 id="system-status" className="visually-hidden">
          {messages.status.heading}
        </h2>
        <Suspense fallback={<ApiStatusPending labels={messages.status} />}>
          <LiveApiStatus labels={messages.status} />
        </Suspense>
      </section>
    </div>
  );
}

async function LatestArticles({ lang, labels }: { lang: Locale; labels: Messages["articles"] }) {
  await connection();
  const result = await loadArticles(lang, { perPage: 3 });
  if (result.kind !== "ok") return <ArticlesUnavailable labels={labels} />;

  // The newest article gets the "New" stamp for its first two weeks.
  return <ArticleList articles={result.data.items} lang={lang} labels={labels} stampNewest />;
}

async function LiveApiStatus({ labels }: { labels: ApiStatusLabels }) {
  // Checked on every request, never at build time or from a cache.
  await connection();
  const status = await getApiStatus(process.env.API_BASE_URL);

  return <ApiStatus status={status} labels={labels} />;
}
