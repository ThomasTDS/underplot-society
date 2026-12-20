import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pagination } from "@/components/articles/Pagination";
import { PageViewCounter } from "@/components/PageViewCounter";
import { Typed } from "@/components/typed/Typed";
import { reviewLabels } from "@/components/reviews/ReviewCard";
import { ReviewList, ReviewsUnavailable } from "@/components/reviews/ReviewList";
import styles from "@/components/articles/articles.module.css";
import { isLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { loadReviews } from "@/lib/content";
import { isReviewCategory } from "@/lib/content-api";
import { reviewsEnabled } from "@/lib/features";
import { baseMetadata, pageAlternates, samePathInEveryLanguage } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";

const PAGE = /^[1-9]\d{0,3}$/;

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/reviews/[category]">): Promise<Metadata> {
  const { lang, category } = await params;
  if (!isLocale(lang) || !isReviewCategory(category) || !(await reviewsEnabled())) return {};
  const site = await getSiteConfig();
  const messages = getMessages(lang);
  const title = `${messages.reviews.categories[category].title} · ${messages.reviews.heading}`;
  const base = baseMetadata(site, lang, messages.home.tagline);

  // Later pages are their own canonical pages; the fallback notice is not.
  const { page } = await searchParams;
  const later = typeof page === "string" && PAGE.test(page) && page !== "1";
  const path = `/reviews/${category}`;
  const canonical = `/${lang}${path}${later ? `?page=${page}` : ""}`;

  return {
    ...base,
    title,
    alternates: later ? pageAlternates(site, canonical, {}, undefined) : pageAlternates(site, canonical, samePathInEveryLanguage(path), path),
    openGraph: { ...base.openGraph, url: canonical, title },
  };
}

/** The reviews of one category, newest first. */
export default async function ReviewCategoryPage({ params, searchParams }: PageProps<"/[lang]/reviews/[category]">) {
  const { lang, category } = await params;
  if (!isLocale(lang) || !isReviewCategory(category) || !(await reviewsEnabled())) notFound();
  const messages = getMessages(lang);
  const labels = reviewLabels(messages);

  const query = await searchParams;
  const pageParam = typeof query.page === "string" ? query.page : undefined;
  if (pageParam !== undefined && !PAGE.test(pageParam)) notFound();
  const page = pageParam ? Number(pageParam) : 1;

  const result = await loadReviews(lang, { category, page });
  if (result.kind === "not-found") notFound();
  if (result.kind !== "error" && page > result.data.lastPage && page > 1) notFound();

  const href = (target: number) => `/${lang}/reviews/${category}${target > 1 ? `?page=${target}` : ""}`;

  return (
    <div className={styles.page}>
      <PageViewCounter path={`/${lang}/reviews/${category}`} />
      <p className={styles.meta}>
        <Link href={`/${lang}/reviews`}>{labels.heading}</Link>
      </p>
      <Typed as="h1" className={styles.pageTitle} text={labels.categories[category].title} />
      {query.unavailable === "review" && (
        <p className={styles.fallback} role="status">
          {labels.notInLanguage}
        </p>
      )}
      {result.kind === "error" ? (
        <ReviewsUnavailable labels={labels} />
      ) : (
        <>
          <ReviewList reviews={result.data.items} lang={lang} labels={labels} />
          <Pagination page={result.data.page} lastPage={result.data.lastPage} href={href} labels={messages.articles} />
        </>
      )}
    </div>
  );
}
