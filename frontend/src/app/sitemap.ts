import type { MetadataRoute } from "next";
import { getInstitutionalPage, institutionalPageKeys, institutionalPath } from "@/content/pages";
import { htmlLang, locales, type Locale } from "@/i18n/config";
import type { ArticleSummary, ReviewCategoryCount, ReviewSummary, WalkthroughSummary } from "@/lib/content-api";
import { loadArticles, loadReviews, loadWalkthroughs } from "@/lib/content";
import { reviewsEnabled } from "@/lib/features";
import { getSiteConfig } from "@/seo/site";

/** One sitemap per language: /sitemap/en.xml, /sitemap/pt-br.xml, /sitemap/es.xml. */
export async function generateSitemaps() {
  return locales.map((id) => ({ id }));
}

const MAX_PAGES = 200; // 50 per page: 10,000 articles, far beyond what the site will have.

export default async function sitemap({ id }: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const locale = (await id) as Locale;
  const site = await getSiteConfig();
  if (!site.url || !site.indexable || !locales.includes(locale)) return [];

  const absolute = (path: string) => new URL(path, site.url!).toString();
  const sameEverywhere = (rest: string) => ({
    languages: Object.fromEntries(locales.map((l) => [htmlLang[l], absolute(`/${l}${rest}`)])),
  });

  const entries: MetadataRoute.Sitemap = [
    { url: absolute(`/${locale}`), alternates: sameEverywhere("") },
    { url: absolute(`/${locale}/articles`), alternates: sameEverywhere("/articles") },
    { url: absolute(`/${locale}/walkthroughs`), alternates: sameEverywhere("/walkthroughs") },
    ...institutionalPageKeys.map((key) => {
      const rest = institutionalPath[key];
      return {
        url: absolute(`/${locale}${rest}`),
        lastModified: getInstitutionalPage(locale, key).updated,
        alternates: sameEverywhere(rest),
      };
    }),
  ];

  for (const article of await allArticles(locale)) {
    entries.push({ url: absolute(`/${locale}/articles/${article.slug}`), lastModified: article.publishedAt });
  }
  for (const walkthrough of await allWalkthroughs(locale)) {
    entries.push({ url: absolute(`/${locale}/walkthroughs/${walkthrough.slug}`), lastModified: walkthrough.publishedAt });
  }
  if (await reviewsEnabled()) {
    const { reviews, categories } = await allReviews(locale);
    // The list and each kind's filter, once something is out.
    if (reviews.length > 0) entries.push({ url: absolute(`/${locale}/reviews`), alternates: sameEverywhere("/reviews") });
    for (const { category } of categories.filter((c) => c.published > 0)) {
      entries.push({ url: absolute(`/${locale}/reviews/${category}`), alternates: sameEverywhere(`/reviews/${category}`) });
    }
    for (const review of reviews) {
      entries.push({ url: absolute(`/${locale}/reviews/${review.category}/${review.slug}`), lastModified: review.publishedAt });
    }
  }
  return entries;
}

/** Every published review in the language, and how many of each kind. */
async function allReviews(locale: Locale): Promise<{ reviews: ReviewSummary[]; categories: ReviewCategoryCount[] }> {
  const reviews: ReviewSummary[] = [];
  let categories: ReviewCategoryCount[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const result = await loadReviews(locale, { page, perPage: 50 });
    if (result.kind !== "ok") break;
    reviews.push(...result.data.items);
    categories = result.data.categories;
    if (page >= result.data.lastPage) break;
  }
  return { reviews, categories };
}

/** Every published article in the language. A failed page ends the list early. */
async function allArticles(locale: Locale): Promise<ArticleSummary[]> {
  const articles: ArticleSummary[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const result = await loadArticles(locale, { page, perPage: 50 });
    if (result.kind !== "ok") break;
    articles.push(...result.data.items);
    if (page >= result.data.lastPage) break;
  }
  return articles;
}

/** Every published walkthrough in the language. A failed page ends the list early. */
async function allWalkthroughs(locale: Locale): Promise<WalkthroughSummary[]> {
  const walkthroughs: WalkthroughSummary[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const result = await loadWalkthroughs(locale, { page, perPage: 50 });
    if (result.kind !== "ok") break;
    walkthroughs.push(...result.data.items);
    if (page >= result.data.lastPage) break;
  }
  return walkthroughs;
}
