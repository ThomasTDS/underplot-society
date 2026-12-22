import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AreaFilter } from "@/components/articles/AreaFilter";
import { ArticleList, ArticlesUnavailable } from "@/components/articles/ArticleList";
import { Pagination } from "@/components/articles/Pagination";
import { Thinking } from "@/components/thinking/Thinking";
import { Typed } from "@/components/typed/Typed";
import { PageViewCounter } from "@/components/PageViewCounter";
import styles from "@/components/articles/articles.module.css";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages, type Messages } from "@/i18n/dictionaries";
import { loadAreas, loadArticles } from "@/lib/content";
import { baseMetadata, pageAlternates, samePathInEveryLanguage } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/articles">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const site = await getSiteConfig();
  const labels = getMessages(lang).articles;
  const base = baseMetadata(site, lang, getMessages(lang).home.tagline);

  // Filtered and later pages are their own canonical pages; the fallback notice is not.
  const query = await searchParams;
  const canonicalQuery = new URLSearchParams();
  if (typeof query.area === "string" && SLUG.test(query.area)) canonicalQuery.set("area", query.area);
  if (typeof query.page === "string" && /^[1-9]\d{0,3}$/.test(query.page) && query.page !== "1") {
    canonicalQuery.set("page", query.page);
  }
  const qs = canonicalQuery.toString();
  const canonical = `/${lang}/articles${qs ? `?${qs}` : ""}`;

  return {
    ...base,
    title: labels.heading,
    // Area slugs differ per language, so only the unfiltered list has translations.
    alternates: qs
      ? pageAlternates(site, canonical, {}, undefined)
      : pageAlternates(site, canonical, samePathInEveryLanguage("/articles"), "/articles"),
    openGraph: { ...base.openGraph, url: canonical, title: labels.heading },
  };
}

export default async function ArticlesPage({ params, searchParams }: PageProps<"/[lang]/articles">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const labels = getMessages(lang).articles;

  return (
    <div className={styles.page}>
      <PageViewCounter path={`/${lang}/articles`} />
      <Typed as="h1" className={styles.pageTitle} text={labels.heading} />
      <p className={styles.intro}>{labels.intro}</p>
      <Suspense fallback={<Thinking label={labels.thinking} />}>
        <Articles lang={lang} labels={labels} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Articles({
  lang,
  labels,
  searchParams,
}: {
  lang: Locale;
  labels: Messages["articles"];
  searchParams: PageProps<"/[lang]/articles">["searchParams"];
}) {
  const query = await searchParams;
  const area = typeof query.area === "string" ? query.area : undefined;
  const pageParam = typeof query.page === "string" ? query.page : undefined;
  if ((area !== undefined && !SLUG.test(area)) || (pageParam !== undefined && !/^[1-9]\d{0,3}$/.test(pageParam))) {
    notFound();
  }
  const page = pageParam ? Number(pageParam) : 1;

  const [articles, areas] = await Promise.all([loadArticles(lang, { area, page }), loadAreas(lang)]);
  if (articles.kind === "not-found") notFound();
  if (articles.kind === "error") return <ArticlesUnavailable labels={labels} />;
  if (page > articles.data.lastPage && page > 1) notFound();

  const href = (target: number) => {
    const search = new URLSearchParams();
    if (area) search.set("area", area);
    if (target > 1) search.set("page", String(target));
    const qs = search.toString();
    return `/${lang}/articles${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      {query.unavailable === "article" && (
        <p className={styles.fallback} role="status">
          {labels.notInLanguage}
        </p>
      )}
      {areas.kind === "ok" && areas.data.length > 0 && (
        <AreaFilter areas={areas.data} current={area} lang={lang} labels={labels} />
      )}
      <ArticleList articles={articles.data.items} lang={lang} labels={labels} />
      <Pagination page={articles.data.page} lastPage={articles.data.lastPage} href={href} labels={labels} />
    </>
  );
}
