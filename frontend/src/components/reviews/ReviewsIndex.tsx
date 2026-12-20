import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Pagination } from "@/components/articles/Pagination";
import { PageViewCounter } from "@/components/PageViewCounter";
import { Typed } from "@/components/typed/Typed";
import styles from "@/components/articles/articles.module.css";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { loadReviews, loadUpcomingReview } from "@/lib/content";
import type { ReviewCategory } from "@/lib/content-api";
import { baseMetadata, pageAlternates, samePathInEveryLanguage } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";
import { reviewLabels } from "./ReviewCard";
import { ReviewFilters } from "./ReviewFilters";
import { ReviewList, ReviewsUnavailable } from "./ReviewList";
import reviewStyles from "./reviews.module.css";

export const PAGE = /^[1-9]\d{0,3}$/;

/** The list's metadata: every filter is its own canonical page, in every language. */
export async function reviewsMetadata(
  lang: Locale,
  category: ReviewCategory | undefined,
  pageParam: string | string[] | undefined,
): Promise<Metadata> {
  const site = await getSiteConfig();
  const labels = getMessages(lang).reviews;
  const title = category ? `${labels.categories[category]} · ${labels.heading}` : labels.heading;
  const base = baseMetadata(site, lang, labels.description);

  // Later pages are their own canonical pages; the fallback notice is not.
  const later = typeof pageParam === "string" && PAGE.test(pageParam) && pageParam !== "1";
  const path = category ? `/reviews/${category}` : "/reviews";
  const canonical = `/${lang}${path}${later ? `?page=${pageParam}` : ""}`;

  // A kind with nothing out yet is an empty page: not one to find in a search.
  let robots: Metadata["robots"];
  if (category) {
    const result = await loadReviews(lang, { category, perPage: 1 });
    if (result.kind === "ok" && result.data.total === 0) robots = { index: false, follow: true };
  }

  return {
    ...base,
    title,
    ...(robots ? { robots } : {}),
    alternates: later ? pageAlternates(site, canonical, {}, undefined) : pageAlternates(site, canonical, samePathInEveryLanguage(path), path),
    openGraph: { ...base.openGraph, url: canonical, title },
  };
}

/**
 * The reviews, all or of one kind, newest first: the title, a few words on the
 * section, the filters, then the grid, which the next scheduled review closes.
 */
export async function ReviewsIndex({
  lang,
  category,
  query,
}: {
  lang: Locale;
  category: ReviewCategory | undefined;
  query: Record<string, string | string[] | undefined>;
}) {
  const messages = getMessages(lang);
  const labels = reviewLabels(messages);

  const pageParam = typeof query.page === "string" ? query.page : undefined;
  if (pageParam !== undefined && !PAGE.test(pageParam)) notFound();
  const page = pageParam ? Number(pageParam) : 1;

  const [result, upcoming] = await Promise.all([loadReviews(lang, { category, page }), loadUpcomingReview(lang)]);
  if (result.kind === "not-found") notFound();
  if (result.kind !== "error" && page > result.data.lastPage && page > 1) notFound();

  const path = `/${lang}/reviews${category ? `/${category}` : ""}`;
  const href = (target: number) => `${path}${target > 1 ? `?page=${target}` : ""}`;

  return (
    <div className={styles.page}>
      <PageViewCounter path={path} />
      <Typed as="h1" className={styles.pageTitle} text={labels.heading} />
      <p className={reviewStyles.intro}>{labels.intro}</p>
      {query.unavailable === "review" && (
        <p className={styles.fallback} role="status">
          {labels.notInLanguage}
        </p>
      )}
      {result.kind === "error" ? (
        <ReviewsUnavailable labels={labels} />
      ) : (
        <>
          <ReviewFilters counts={result.data.categories} current={category} lang={lang} labels={labels} />
          <ReviewList
            reviews={result.data.items}
            upcoming={page === 1 && upcoming.kind === "ok" ? upcoming.data : null}
            lang={lang}
            labels={labels}
            soon={messages.upcoming.label}
          />
          <Pagination page={result.data.page} lastPage={result.data.lastPage} href={href} labels={messages.articles} />
        </>
      )}
    </div>
  );
}
