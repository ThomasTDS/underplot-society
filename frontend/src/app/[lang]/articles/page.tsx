import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { choicePath, CountedFilter, parseSlugs } from "@/components/articles/CountedFilter";
import { AreaIcon } from "@/components/articles/FilterIcon";
import { ComingSoon } from "@/components/articles/ComingSoon";
import { ArticleList, ArticlesUnavailable } from "@/components/articles/ArticleList";
import { Pagination } from "@/components/articles/Pagination";
import { ListSearch } from "@/components/search/ListSearch";
import { Thinking } from "@/components/thinking/Thinking";
import { Typed } from "@/components/typed/Typed";
import { PageViewCounter } from "@/components/PageViewCounter";
import styles from "@/components/articles/articles.module.css";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages, type Messages } from "@/i18n/dictionaries";
import { loadAreas, loadArticles, loadUpcoming } from "@/lib/content";
import { baseMetadata, pageAlternates, samePathInEveryLanguage } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";
import { FIRST_WITH_UPCOMING, parseSearch, withParams } from "@/lib/search";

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

  // A search is for the reader who made it, not for the search engines.
  const searching = typeof query.q === "string" && parseSearch(query.q) !== undefined;

  return {
    ...base,
    ...(searching ? { robots: { index: false, follow: true } } : {}),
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
  const q = parseSearch(query.q);
  const pageParam = typeof query.page === "string" ? query.page : undefined;
  if (q === null) notFound();
  if (areas === null || (pageParam !== undefined && !/^[1-9]\d{0,3}$/.test(pageParam))) {
    notFound();
  }
  const area = areas.length > 0 ? [...areas].sort().join(",") : undefined;
  const page = pageParam ? Number(pageParam) : 1;

  // The next scheduled articles open the whole list (no filter, no search) as its first
  // card: the first page then holds one fewer, and each later page starts one sooner,
  // so every page shows 12 cards.
  const whole = area === undefined && q === undefined;
  const [filter, upcoming] = await Promise.all([loadAreas(lang), whole ? loadUpcoming(lang) : null]);
  const soon = upcoming?.kind === "ok" ? upcoming.data : [];
  const articles = await loadArticles(lang, { area, q, first: soon.length > 0 ? FIRST_WITH_UPCOMING : undefined, page });
  if (articles.kind === "not-found") notFound();
  if (articles.kind === "error") return <ArticlesUnavailable labels={labels} />;
  if (page > articles.data.lastPage && page > 1) notFound();

  // The search stays on as the filter and the pages change.
  const path = (slugs: readonly string[]) => withParams(choicePath(`/${lang}/articles`, "area", slugs), { q });
  const href = (target: number) => withParams(path(areas), { page: target > 1 ? target : undefined });
  const search = getMessages(lang).search;
  const found = articles.data;

  return (
    <>
      {query.unavailable === "article" && (
        <p className={styles.fallback} role="status">
          {labels.notInLanguage}
        </p>
      )}
      <ListSearch
        action={path(areas)}
        q={q}
        clearHref={q !== undefined || areas.length > 0 ? `/${lang}/articles` : undefined}
        labels={search}
      />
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
      {q !== undefined && found.items.length === 0 ? (
        <p className={styles.notice} role="status">
          {search.noResults.replace("{q}", q)}
        </p>
      ) : (
        <ArticleList
          articles={articles.data.items}
          lang={lang}
          labels={labels}
          upcoming={page === 1 && soon.length > 0 ? <ComingSoon items={soon} lang={lang} labels={getMessages(lang).upcoming} articleLabels={labels} /> : undefined}
        />
      )}
      <Pagination page={articles.data.page} lastPage={articles.data.lastPage} href={href} labels={labels} />
    </>
  );
}
