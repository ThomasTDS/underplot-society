import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Locale } from "@/i18n/config";
import {
  getArticle,
  getSurvey,
  getReview,
  getUpcomingReview,
  getWalkthrough,
  listAreas,
  listArticles,
  listUpcoming,
  listReviews,
  listUpcomingWalkthroughs,
  listWalkthroughs,
  type AreaFilterData,
  type Article,
  type ArticlePage,
  type Result,
  type Review,
  sortCategories,
  type ReviewCategory,
  type ReviewPage,
  type UpcomingReview,
  type Survey,
  type Upcoming,
  type UpcomingWalkthrough,
  type Walkthrough,
  type WalkthroughPage,
} from "./content-api";
import { contentTags } from "./content-tags";

/**
 * Content as the pages read it: cached in the site's server, tagged, and dropped on
 * demand when the panel changes something (POST /internal/revalidate, sent by the
 * backend). Entries also refresh on their own every few minutes, which is what
 * makes scheduled articles appear without any event.
 *
 * A failed API call is never cached: it is thrown inside the cached function, so
 * the next request tries again, and turned into { kind: "error" } outside it.
 */

const CONTENT_LIFE = {
  stale: 60, // a browser may reuse a page for a minute
  revalidate: 300, // refreshed in the background after 5 minutes (scheduled articles)
  expire: 3600, // never served if older than an hour
};

class Unavailable extends Error {}

function cachedOrThrow<T>(result: Result<T>): Result<T> {
  if (result.kind === "error") throw new Unavailable();
  return result;
}

async function cachedArticles(locale: Locale, area: string | undefined, first: number | undefined, page: number, perPage: number | undefined) {
  "use cache";
  cacheLife(CONTENT_LIFE);
  cacheTag(...contentTags.list(locale));
  return cachedOrThrow(await listArticles(locale, { area, first, page, perPage }));
}

async function cachedArticle(locale: Locale, slug: string) {
  "use cache";
  cacheLife(CONTENT_LIFE);
  // Tagged by slug even when not found, so publishing that slug drops the miss.
  cacheTag(...contentTags.article(locale, slug));
  return cachedOrThrow(await getArticle(locale, slug));
}

/** Refreshed every minute: the card must leave soon after its article comes out. */
const UPCOMING_LIFE = { ...CONTENT_LIFE, revalidate: 60 };

async function cachedUpcoming(locale: Locale) {
  "use cache";
  cacheLife(UPCOMING_LIFE);
  // Any change to the articles of a language may change what is coming next.
  cacheTag(...contentTags.list(locale));
  return cachedOrThrow(await listUpcoming(locale));
}

async function cachedWalkthroughs(locale: Locale, platform: string | undefined, first: number | undefined, page: number, perPage: number | undefined) {
  "use cache";
  cacheLife(CONTENT_LIFE);
  cacheTag(...contentTags.walkthroughs(locale));
  return cachedOrThrow(await listWalkthroughs(locale, { platform, first, page, perPage }));
}

async function cachedWalkthrough(locale: Locale, slug: string) {
  "use cache";
  cacheLife(CONTENT_LIFE);
  cacheTag(...contentTags.walkthrough(locale, slug));
  return cachedOrThrow(await getWalkthrough(locale, slug));
}

async function cachedUpcomingWalkthroughs(locale: Locale) {
  "use cache";
  cacheLife(UPCOMING_LIFE);
  cacheTag(...contentTags.walkthroughs(locale));
  return cachedOrThrow(await listUpcomingWalkthroughs(locale));
}

async function cachedReviews(locale: Locale, categories: ReviewCategory[], first: number | undefined, page: number, perPage: number | undefined) {
  "use cache";
  cacheLife(CONTENT_LIFE);
  cacheTag(...contentTags.reviews(locale));
  return cachedOrThrow(await listReviews(locale, { categories, first, page, perPage }));
}

async function cachedReview(locale: Locale, slug: string) {
  "use cache";
  cacheLife(CONTENT_LIFE);
  cacheTag(...contentTags.review(locale, slug));
  return cachedOrThrow(await getReview(locale, slug));
}

async function cachedUpcomingReview(locale: Locale) {
  "use cache";
  cacheLife(UPCOMING_LIFE);
  cacheTag(...contentTags.reviews(locale));
  return cachedOrThrow(await getUpcomingReview(locale));
}

async function cachedSurvey(locale: Locale) {
  "use cache";
  cacheLife(UPCOMING_LIFE);
  cacheTag(...contentTags.survey(locale));
  return cachedOrThrow(await getSurvey(locale));
}

async function cachedAreas(locale: Locale) {
  "use cache";
  cacheLife(CONTENT_LIFE);
  cacheTag(...contentTags.areas(locale));
  return cachedOrThrow(await listAreas(locale));
}

/**
 * A search is read straight from the API, never cached: any words may come, and each
 * would be an entry of its own.
 */
async function orError<T>(load: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await load();
  } catch {
    return { kind: "error" };
  }
}

export function loadArticles(
  locale: Locale,
  query: { area?: string; q?: string; first?: number; page?: number; perPage?: number } = {},
): Promise<Result<ArticlePage>> {
  if (query.q) return orError(() => listArticles(locale, query));
  return orError(() => cachedArticles(locale, query.area, query.first, query.page ?? 1, query.perPage));
}

export function loadArticle(locale: Locale, slug: string): Promise<Result<Article>> {
  return orError(() => cachedArticle(locale, slug));
}

export function loadAreas(locale: Locale): Promise<Result<AreaFilterData>> {
  return orError(() => cachedAreas(locale));
}

/**
 * The next scheduled articles. One whose time has come is dropped here, even if the
 * cache has not caught up yet: the card never shows a date in the past.
 */
export async function loadUpcoming(locale: Locale, now = Date.now()): Promise<Result<Upcoming[]>> {
  const result = await orError(() => cachedUpcoming(locale));
  if (result.kind !== "ok") return result;
  return { kind: "ok", data: result.data.filter((item) => Date.parse(item.publishedAt) > now) };
}

export function loadWalkthroughs(
  locale: Locale,
  query: { platform?: string; q?: string; first?: number; page?: number; perPage?: number } = {},
): Promise<Result<WalkthroughPage>> {
  if (query.q) return orError(() => listWalkthroughs(locale, query));
  return orError(() => cachedWalkthroughs(locale, query.platform, query.first, query.page ?? 1, query.perPage));
}

export function loadWalkthrough(locale: Locale, slug: string): Promise<Result<Walkthrough>> {
  return orError(() => cachedWalkthrough(locale, slug));
}

export function loadReviews(
  locale: Locale,
  query: { categories?: readonly ReviewCategory[]; q?: string; first?: number; page?: number; perPage?: number } = {},
): Promise<Result<ReviewPage>> {
  if (query.q) return orError(() => listReviews(locale, query));
  // Sorted, so one choice of kinds is one cache entry.
  return orError(() => cachedReviews(locale, sortCategories(query.categories ?? []), query.first, query.page ?? 1, query.perPage));
}

export function loadReview(locale: Locale, slug: string): Promise<Result<Review>> {
  return orError(() => cachedReview(locale, slug));
}

/** The next scheduled review, of any kind, or null. */
export function loadUpcomingReview(locale: Locale): Promise<Result<UpcomingReview | null>> {
  return orError(() => cachedUpcomingReview(locale));
}

/** The next scheduled walkthroughs; as loadUpcoming, never one whose time has come. */
export async function loadUpcomingWalkthroughs(locale: Locale, now = Date.now()): Promise<Result<UpcomingWalkthrough[]>> {
  const result = await orError(() => cachedUpcomingWalkthroughs(locale));
  if (result.kind !== "ok") return result;
  return { kind: "ok", data: result.data.filter((item) => Date.parse(item.publishedAt) > now) };
}

/** The current survey; none once its end has passed, even before the cache refreshes. */
export async function loadSurvey(locale: Locale, now = Date.now()): Promise<Result<Survey | null>> {
  const result = await orError(() => cachedSurvey(locale));
  if (result.kind !== "ok" || result.data === null) return result;
  const { endsAt } = result.data;
  return endsAt !== null && Date.parse(endsAt) <= now ? { kind: "ok", data: null } : result;
}
