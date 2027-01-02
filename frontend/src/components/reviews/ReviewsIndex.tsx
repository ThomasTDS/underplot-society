import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Pagination } from "@/components/articles/Pagination";
import { PageViewCounter } from "@/components/PageViewCounter";
import { Typed } from "@/components/typed/Typed";
import styles from "@/components/articles/articles.module.css";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { ListSearch } from "@/components/search/ListSearch";
import { FIRST_WITH_UPCOMING, parseSearch, withParams } from "@/lib/search";
import { loadReviews, loadUpcomingReview } from "@/lib/content";
import type { ReviewCategory } from "@/lib/content-api";
import { baseMetadata, pageAlternates, samePathInEveryLanguage } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";
import { reviewLabels } from "./ReviewCard";
import { ReviewFilters, reviewsPath } from "./ReviewFilters";
import { ReviewList, ReviewsUnavailable } from "./ReviewList";

export const PAGE = /^[1-9]\d{0,3}$/;

/**
 * The list's metadata: all reviews and each kind are their own canonical page, in every
 * language. A choice of several kinds is a page to browse, not one to find in a search.
 */
export async function reviewsMetadata(
  lang: Locale,
  categories: readonly ReviewCategory[],
  pageParam: string | string[] | undefined,
  qParam?: string | string[],
): Promise<Metadata> {
  const site = await getSiteConfig();
  const labels = getMessages(lang).reviews;
  const names = categories.map((c) => labels.categories[c]).join(", ");
  const title = categories.length > 0 ? `${names} · ${labels.heading}` : labels.heading;
  const base = baseMetadata(site, lang, labels.description);

  // Later pages are their own canonical pages; the fallback notice is not.
  const later = typeof pageParam === "string" && PAGE.test(pageParam) && pageParam !== "1";
  const path = reviewsPath(lang, categories).slice(lang.length + 1);
  const canonical = `/${lang}${path}${later ? `${path.includes("?") ? "&" : "?"}page=${pageParam}` : ""}`;

  // A kind with nothing out yet is an empty page: not one to find in a search.
  let robots: Metadata["robots"];
  // A search is for the reader who made it, as is a choice of several kinds.
  if (categories.length > 1 || (typeof qParam === "string" && parseSearch(qParam) !== undefined)) {
    robots = { index: false, follow: true };
  } else if (categories.length === 1) {
    const result = await loadReviews(lang, { categories, perPage: 1 });
    if (result.kind === "ok" && result.data.total === 0) robots = { index: false, follow: true };
  }

  const ownPage = !later && categories.length <= 1;
  return {
    ...base,
    title,
    ...(robots ? { robots } : {}),
    alternates: ownPage ? pageAlternates(site, canonical, samePathInEveryLanguage(path), path) : pageAlternates(site, canonical, {}, undefined),
    openGraph: { ...base.openGraph, url: canonical, title },
  };
}

/**
 * The reviews, all or of the kinds chosen, newest first: the title, a few words on the
 * section, the filters, then the grid. The next scheduled review opens the grid on the
 * first page of every kind, never with a filter.
 */
export async function ReviewsIndex({
  lang,
  categories,
  query,
}: {
  lang: Locale;
  /** Empty for every kind. */
  categories: readonly ReviewCategory[];
  query: Record<string, string | string[] | undefined>;
}) {
  const messages = getMessages(lang);
  const labels = reviewLabels(messages);

  const pageParam = typeof query.page === "string" ? query.page : undefined;
  const q = parseSearch(query.q);
  if (q === null || (pageParam !== undefined && !PAGE.test(pageParam))) notFound();
  const page = pageParam ? Number(pageParam) : 1;

  // The next scheduled review opens the whole list (no kind chosen, no search) as its
  // first card: the first page then holds one fewer, and each later page starts one
  // sooner, so every page shows 12 cards.
  const whole = categories.length === 0 && q === undefined;
  const upcoming = whole ? await loadUpcomingReview(lang) : null;
  const next = upcoming?.kind === "ok" ? upcoming.data : null;
  const result = await loadReviews(lang, { categories, q, first: next ? FIRST_WITH_UPCOMING : undefined, page });
  if (result.kind === "not-found") notFound();
  if (result.kind !== "error" && page > result.data.lastPage && page > 1) notFound();

  const path = reviewsPath(lang, categories);
  // The search stays on as the kinds and the pages change.
  const href = (target: number) => withParams(path, { q, page: target > 1 ? target : undefined });

  return (
    <div className={styles.page}>
      {/* A choice of several kinds counts as the reviews page. */}
      <PageViewCounter path={categories.length > 1 ? `/${lang}/reviews` : path} />
      <Typed as="h1" className={styles.pageTitle} text={labels.heading} />
      <p className={styles.intro}>{labels.intro}</p>
      {query.unavailable === "review" && (
        <p className={styles.fallback} role="status">
          {labels.notInLanguage}
        </p>
      )}
      {result.kind === "error" ? (
        <ReviewsUnavailable labels={labels} />
      ) : (
        <>
          <ListSearch
            action={path}
            q={q}
            clearHref={q !== undefined || categories.length > 0 ? `/${lang}/reviews` : undefined}
            labels={messages.search}
          />
          <ReviewFilters counts={result.data.categories} current={categories} lang={lang} labels={labels} q={q} />
          {q !== undefined && result.data.items.length === 0 ? (
            <p className={styles.notice} role="status">
              {messages.search.noResults.replace("{q}", q)}
            </p>
          ) : (
            <ReviewList
              reviews={result.data.items}
              upcoming={page === 1 ? next : null}
              lang={lang}
              labels={labels}
              soon={messages.upcoming}
            />
          )}
          <Pagination page={result.data.page} lastPage={result.data.lastPage} href={href} labels={messages.articles} />
        </>
      )}
    </div>
  );
}
