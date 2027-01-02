import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { choicePath, CountedFilter, parseSlugs } from "@/components/articles/CountedFilter";
import { AreaIcon } from "@/components/articles/FilterIcon";
import { ComingSoon } from "@/components/articles/ComingSoon";
import { ArticleList, ArticlesUnavailable } from "@/components/articles/ArticleList";
import { Pagination } from "@/components/articles/Pagination";
import { Thinking } from "@/components/thinking/Thinking";
import { Typed } from "@/components/typed/Typed";
import { PageViewCounter } from "@/components/PageViewCounter";
import styles from "@/components/articles/articles.module.css";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages, type Messages } from "@/i18n/dictionaries";
import { loadAreas, loadArticles, loadUpcoming } from "@/lib/content";
import { baseMetadata, pageAlternates, samePathInEveryLanguage } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/articles">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const site = await getSiteConfig();
  const labels = getMessages(lang).articles;
  const base = baseMetadata(site, lang, getMessages(lang).home.tagline);

  // Filtered and later pages are their own canonical pages; the fallback notice is not.
  const query = await searchParams;
  const canonicalQuery = new URLSearchParams();
  // One address per choice of areas, in alphabetical order (as the filter's links).
  const areas = parseSlugs(query.area);
  if (areas && areas.length > 0) canonicalQuery.set("area", [...areas].sort().join(","));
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
  const areas = parseSlugs(query.area);
  const pageParam = typeof query.page === "string" ? query.page : undefined;
  if (areas === null || (pageParam !== undefined && !/^[1-9]\d{0,3}$/.test(pageParam))) {
    notFound();
  }
  const area = areas.length > 0 ? [...areas].sort().join(",") : undefined;
  const page = pageParam ? Number(pageParam) : 1;

  // The next scheduled articles open the whole list, never a filtered one or a later page.
  const whole = area === undefined && page === 1;
  const [articles, filter, upcoming] = await Promise.all([
    loadArticles(lang, { area, page }),
    loadAreas(lang),
    whole ? loadUpcoming(lang) : null,
  ]);
  const soon = upcoming?.kind === "ok" ? upcoming.data : [];
  if (articles.kind === "not-found") notFound();
  if (articles.kind === "error") return <ArticlesUnavailable labels={labels} />;
  if (page > articles.data.lastPage && page > 1) notFound();

  const path = (slugs: readonly string[]) => choicePath(`/${lang}/articles`, "area", slugs);
  const href = (target: number) => {
    const list = path(areas);
    return target === 1 ? list : `${list}${list.includes("?") ? "&" : "?"}page=${target}`;
  };

  return (
    <>
      {query.unavailable === "article" && (
        <p className={styles.fallback} role="status">
          {labels.notInLanguage}
        </p>
      )}
      {/* One area alone filters nothing. */}
      {filter.kind === "ok" && filter.data.areas.length > 1 && (
        <CountedFilter
          choices={filter.data.areas}
          total={filter.data.published}
          current={areas}
          path={path}
          labels={{ filter: labels.filterLabel, all: labels.allAreas }}
          icon={(slug) => <AreaIcon slug={slug} />}
        />
      )}
      <ArticleList
        articles={articles.data.items}
        lang={lang}
        labels={labels}
        upcoming={soon.length > 0 ? <ComingSoon items={soon} lang={lang} labels={getMessages(lang).upcoming} articleLabels={labels} /> : undefined}
      />
      <Pagination page={articles.data.page} lastPage={articles.data.lastPage} href={href} labels={labels} />
    </>
  );
}
