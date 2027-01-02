import "server-only";
import type { Locale } from "@/i18n/config";
import { DEFAULT_TIMEOUT_MS } from "./api-status";

/**
 * Reads published content from the backend API (server only). Every answer is
 * checked against the expected shape; anything unexpected counts as an error, so a
 * broken or hostile response never reaches the page as if it were content.
 */

export type Area = { slug: string; name: string };

/** A filter's choice (an area, a platform) with how many are out under it. */
export type FilterCount = { slug: string; name: string; published: number };

/** The article filter: each area with how many of its articles are out, and all of them. */
export type AreaFilterData = { areas: FilterCount[]; published: number };
/** credit: who made or owns the image, or null. */
/** A smaller copy of a cover, for a srcset. */
export type CoverVariant = { url: string; width: number; height: number };
export type Cover = { url: string; alt: string; width: number; height: number; credit?: string | null; variants?: CoverVariant[] };
/** One line of an article's fact sheet, in the page's language: "Game: Monster Rancher". */
export type Fact = { label: string; value: string };

export type ArticleSummary = {
  /** "Nº 003"; null until the article is first published. */
  number: number | null;
  slug: string;
  title: string;
  summary: string;
  publishedAt: string;
  area: Area | null;
  cover: Cover | null;
  facts: Fact[];
};

/** A scheduled article, as the "coming soon" card shows it: no slug, no text. */
export type Upcoming = Pick<ArticleSummary, "number" | "title" | "summary" | "publishedAt" | "area" | "cover">;

export type Article = ArticleSummary & {
  /** Sanitized by the API (two layers, see the backend's App\Support\Markdown). */
  bodyHtml: string;
  /** Slug in each language the article is published in. */
  translations: Partial<Record<Locale, string>>;
  seo: { title: string; description: string };
  updatedAt: string | null;
};

export type ArticlePage = {
  items: ArticleSummary[];
  page: number;
  lastPage: number;
  total: number;
};

/** A walkthrough in a list. Genres are one or two, in the page's language. */
export type WalkthroughSummary = {
  /** "Nº 001", counted apart from the articles; null until first published. */
  number: number | null;
  slug: string;
  title: string;
  /** The game's synopsis. */
  summary: string;
  publishedAt: string;
  cover: Cover | null;
  platform: string | null;
  genres: string[];
};

/** A scheduled walkthrough, as its "coming soon" card shows it: no slug, no text. */
export type UpcomingWalkthrough = Omit<WalkthroughSummary, "slug">;

/** The game's details; a field left empty in the panel is null and not shown. */
export type Game = {
  platform: string | null;
  genres: string[];
  developer: string | null;
  publisher: string | null;
  releaseYear: number | null;
  franchise: string | null;
  alternativeNames: string | null;
};

/** One chapter of the table of contents (an h2 of the body) and its parts (h3). */
export type TocEntry = { id: string; title: string; children: { id: string; title: string }[] };

export type Walkthrough = WalkthroughSummary & {
  game: Game;
  /** Sanitized by the API; every h2 and h3 carries the id used in toc. */
  bodyHtml: string;
  toc: TocEntry[];
  translations: Partial<Record<Locale, string>>;
  seo: { title: string; description: string };
  updatedAt: string | null;
};

export type WalkthroughPage = {
  items: WalkthroughSummary[];
  page: number;
  lastPage: number;
  total: number;
  /** Every platform with a walkthrough out, with how many: what the list filters by. */
  platforms: FilterCount[];
  /** How many walkthroughs are out, whatever the filter. */
  published: number;
};

/** The three kinds of review; each is also its filter's address segment (/reviews/card-games). */
export const REVIEW_CATEGORIES = ["videogames", "card-games", "tabletop-rpg"] as const;
export type ReviewCategory = (typeof REVIEW_CATEGORIES)[number];

export function isReviewCategory(value: unknown): value is ReviewCategory {
  return typeof value === "string" && (REVIEW_CATEGORIES as readonly string[]).includes(value);
}

/** Each kind once, in the site's order: the same choice always gives the same address. */
export function sortCategories(categories: readonly ReviewCategory[]): ReviewCategory[] {
  return REVIEW_CATEGORIES.filter((c) => categories.includes(c));
}

/**
 * The kinds in a "?category=videogames,card-games" value; empty when there is none,
 * null when a part is not a kind.
 */
export function parseCategories(value: string | string[] | undefined): ReviewCategory[] | null {
  if (value === undefined) return [];
  if (typeof value !== "string" || value === "") return null;
  const parts = value.split(",");
  return parts.every(isReviewCategory) ? sortCategories(parts) : null;
}

/**
 * A review's fact sheet. Only the game is always set; an entry left empty in the
 * panel, or one the review's kind does not have, is null and not shown.
 */
export type ReviewFacts = {
  game: string;
  platform: string | null;
  genre: string | null;
  /** Only a year ("1998") or a full date ("1994-03-12"), as entered. */
  release: string | null;
  developer: string | null;
  publisher: string | null;
  product: string | null;
  format: string | null;
};

/** A review in a list. */
export type ReviewSummary = {
  /** "Nº 001", counted apart from articles and walkthroughs; null until first published. */
  number: number | null;
  category: ReviewCategory;
  slug: string;
  title: string;
  summary: string;
  /** The verdict in one sentence. */
  verdict: string;
  /** Not shown; only tells which review is new. */
  publishedAt: string;
  cover: Cover | null;
  facts: ReviewFacts;
};

/** The next scheduled review, as its "coming soon" card shows it: nothing to open, no date. */
export type UpcomingReview = Omit<ReviewSummary, "slug" | "verdict">;

/** How many reviews of a kind are out, and whether one is scheduled. */
export type ReviewCategoryCount = { category: ReviewCategory; published: number; scheduled: boolean };

export type Review = ReviewSummary & {
  bodyHtml: string;
  translations: Partial<Record<Locale, string>>;
  seo: { title: string; description: string };
  updatedAt: string | null;
};

export type ReviewPage = {
  items: ReviewSummary[];
  page: number;
  lastPage: number;
  total: number;
  /** Every kind, in order, whatever the filter. */
  categories: ReviewCategoryCount[];
};

/** A survey readers are invited to answer, on an outside service. */
export type Survey = {
  /** Changes with every new survey: tells which one a reader has already opened. */
  id: number;
  title: string;
  text: string;
  /** The form, always https. */
  url: string;
  /** When the site stops showing it, or null. */
  endsAt: string | null;
};

export type Result<T> = { kind: "ok"; data: T } | { kind: "not-found" } | { kind: "error" };

type FetchFn = (input: URL, init: RequestInit) => Promise<Response>;

export type ContentOptions = { baseUrl?: string; fetchFn?: FetchFn; timeoutMs?: number };

export async function listArticles(
  locale: Locale,
  query: { area?: string; q?: string; first?: number; page?: number; perPage?: number } = {},
  options?: ContentOptions,
): Promise<Result<ArticlePage>> {
  const params = new URLSearchParams();
  if (query.area) params.set("area", query.area);
  if (query.q) params.set("q", query.q);
  if (query.first) params.set("first", String(query.first));
  if (query.page && query.page > 1) params.set("page", String(query.page));
  if (query.perPage) params.set("per_page", String(query.perPage));

  // An unknown area or page number is a 422 from the API: for the reader, not found.
  return request(`/api/v1/${locale}/articles?${params}`, parseArticlePage, options, [404, 422]);
}

export async function getArticle(locale: Locale, slug: string, options?: ContentOptions): Promise<Result<Article>> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 200) {
    return { kind: "not-found" };
  }
  return request(`/api/v1/${locale}/articles/${slug}`, (body) => parseArticle(data(body)), options, [404]);
}

export async function listAreas(locale: Locale, options?: ContentOptions): Promise<Result<AreaFilterData>> {
  return request(
    `/api/v1/${locale}/areas`,
    (body) => {
      const areas = list(data(body), parseArea);
      if (!areas || !isObj(body) || !isObj(body.meta)) return null;
      const published = count(body.meta.published);
      // By slug; PHP sends an empty one as [].
      const counts = body.meta.areas;
      if (published === null || !(isObj(counts) || (Array.isArray(counts) && counts.length === 0))) return null;
      const counted = areas.map((area) => ({ ...area, published: count((counts as Record<string, unknown>)[area.slug]) }));
      return counted.every((area) => area.published !== null) ? { areas: counted as FilterCount[], published } : null;
    },
    options,
    [],
  );
}

/** The next scheduled articles (all due at the same, earliest time), in title order. */
export async function listUpcoming(locale: Locale, options?: ContentOptions): Promise<Result<Upcoming[]>> {
  return request(`/api/v1/${locale}/upcoming`, (body) => list(data(body), parseUpcoming), options, []);
}

export async function listWalkthroughs(
  locale: Locale,
  query: { platform?: string; q?: string; first?: number; page?: number; perPage?: number } = {},
  options?: ContentOptions,
): Promise<Result<WalkthroughPage>> {
  const params = new URLSearchParams();
  if (query.platform) params.set("platform", query.platform);
  if (query.q) params.set("q", query.q);
  if (query.first) params.set("first", String(query.first));
  if (query.page && query.page > 1) params.set("page", String(query.page));
  if (query.perPage) params.set("per_page", String(query.perPage));
  return request(`/api/v1/${locale}/walkthroughs?${params}`, parseWalkthroughPage, options, [404, 422]);
}

export async function getWalkthrough(locale: Locale, slug: string, options?: ContentOptions): Promise<Result<Walkthrough>> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 200) {
    return { kind: "not-found" };
  }
  return request(`/api/v1/${locale}/walkthroughs/${slug}`, (body) => parseWalkthrough(data(body)), options, [404]);
}

export async function listReviews(
  locale: Locale,
  query: { categories?: readonly ReviewCategory[]; q?: string; first?: number; page?: number; perPage?: number } = {},
  options?: ContentOptions,
): Promise<Result<ReviewPage>> {
  const params = new URLSearchParams();
  if (query.categories?.length) params.set("category", sortCategories(query.categories).join(","));
  if (query.q) params.set("q", query.q);
  if (query.first) params.set("first", String(query.first));
  if (query.page && query.page > 1) params.set("page", String(query.page));
  if (query.perPage) params.set("per_page", String(query.perPage));
  return request(`/api/v1/${locale}/reviews?${params}`, parseReviewPage, options, [404, 422]);
}

export async function getReview(locale: Locale, slug: string, options?: ContentOptions): Promise<Result<Review>> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 200) {
    return { kind: "not-found" };
  }
  return request(`/api/v1/${locale}/reviews/${slug}`, (body) => parseReview(data(body)), options, [404]);
}

/** The next scheduled review, of any kind, or null when none is. */
export async function getUpcomingReview(locale: Locale, options?: ContentOptions): Promise<Result<UpcomingReview | null>> {
  return request(
    `/api/v1/${locale}/upcoming/reviews`,
    (body) => {
      if (!isObj(body) || !("data" in body)) return null;
      if (body.data === null) return { value: null };
      const item = parseReviewFields(body.data);
      const publishedAt = isObj(body.data) ? str(body.data.published_at) : null;
      if (!item || !publishedAt || Number.isNaN(Date.parse(publishedAt))) return null;
      return { value: { ...item, publishedAt } };
    },
    options,
    [],
  ).then((result) => (result.kind === "ok" ? { kind: "ok", data: result.data.value } : result));
}

/** The next scheduled walkthroughs (all due at the same, earliest time), in title order. */
export async function listUpcomingWalkthroughs(locale: Locale, options?: ContentOptions): Promise<Result<UpcomingWalkthrough[]>> {
  return request(`/api/v1/${locale}/upcoming/walkthroughs`, (body) => list(data(body), parseUpcomingWalkthrough), options, []);
}

/** The current survey in a language; null when there is none. */
export async function getSurvey(locale: Locale, options?: ContentOptions): Promise<Result<Survey | null>> {
  return request(
    `/api/v1/${locale}/survey`,
    (body) => {
      if (!isObj(body) || !("data" in body)) return null;
      if (body.data === null) return { survey: null };
      const survey = parseSurvey(body.data);
      return survey ? { survey } : null;
    },
    options,
    [],
  ).then((result) => (result.kind === "ok" ? { kind: "ok", data: result.data.survey } : result));
}

async function request<T>(
  path: string,
  parse: (body: unknown) => T | null,
  { baseUrl = process.env.API_BASE_URL, fetchFn = fetch, timeoutMs = DEFAULT_TIMEOUT_MS }: ContentOptions = {},
  notFoundStatuses: number[],
): Promise<Result<T>> {
  const url = apiUrl(baseUrl, path);
  if (!url) return { kind: "error" };

  try {
    const response = await fetchFn(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (notFoundStatuses.includes(response.status)) return { kind: "not-found" };
    if (response.status !== 200) return { kind: "error" };

    const parsed = parse(await response.json());
    return parsed === null ? { kind: "error" } : { kind: "ok", data: parsed };
  } catch {
    return { kind: "error" };
  }
}

function apiUrl(baseUrl: string | undefined, path: string): URL | null {
  try {
    const base = new URL(baseUrl?.trim() ?? "");
    return base.protocol === "http:" || base.protocol === "https:" ? new URL(path, base) : null;
  } catch {
    return null;
  }
}

// Shape checks.

type Obj = Record<string, unknown>;

function isObj(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function data(body: unknown): unknown {
  return isObj(body) ? body.data : null;
}

function list<T>(value: unknown, parse: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null;
  const items = value.map(parse);
  return items.every((item) => item !== null) ? (items as T[]) : null;
}

function parseSurvey(value: unknown): Survey | null {
  if (!isObj(value)) return null;
  const { id, title, text, url, ends_at: endsAt } = value;
  if (typeof id !== "number" || !Number.isInteger(id) || id < 1) return null;
  const [t, x, u] = [str(title), str(text), str(url)];
  if (!t || !x || !u) return null;
  // Only an https address becomes a link, whatever the API says.
  let parsed: URL;
  try {
    parsed = new URL(u);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (endsAt !== null && (typeof endsAt !== "string" || Number.isNaN(Date.parse(endsAt)))) return null;
  return { id, title: t, text: x, url: parsed.href, endsAt: endsAt ?? null };
}

function parseArea(value: unknown): Area | null {
  if (!isObj(value)) return null;
  const slug = str(value.slug);
  const name = str(value.name);
  return slug && name ? { slug, name } : null;
}

function parseFilterCount(value: unknown): FilterCount | null {
  const choice = parseArea(value);
  const published = isObj(value) ? count(value.published) : null;
  return choice && published !== null ? { ...choice, published } : null;
}

/** A count: a whole number, zero or more. */
function count(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

function parseCover(value: unknown): Cover | null {
  if (!isObj(value)) return null;
  const url = str(value.url);
  const alt = str(value.alt);
  const { width, height } = value;
  if (!url || alt === null || typeof width !== "number" || typeof height !== "number") return null;
  if (!isWebUrl(url)) return null;
  const credit = optionalText(value.credit);
  const variants = parseVariants(value.variants);
  return { url, alt, width, height, ...(credit ? { credit } : {}), ...(variants.length ? { variants } : {}) };
}

/** Only web URLs may become an image source. */
function isWebUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

/** Smaller copies are an extra: an odd one is left out, and the cover still shows. */
function parseVariants(value: unknown): CoverVariant[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isObj(item)) return [];
    const url = str(item.url);
    const { width, height } = item;
    const ok = url && isWebUrl(url) && Number.isInteger(width) && Number.isInteger(height) && (width as number) > 0 && (height as number) > 0;
    return ok ? [{ url, width: width as number, height: height as number }] : [];
  });
}

/** Optional extras: a missing or odd value means none, not an unusable article. */
function parseNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

function parseFacts(value: unknown): Fact[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isObj(item)) return [];
    const label = str(item.label);
    const factValue = str(item.value);
    return label && factValue ? [{ label, value: factValue }] : [];
  });
}

function parseSummary(value: unknown): ArticleSummary | null {
  if (!isObj(value)) return null;
  const slug = str(value.slug);
  const title = str(value.title);
  const summary = str(value.summary);
  const publishedAt = str(value.published_at);
  if (!slug || !title || summary === null || !publishedAt) return null;

  const area = value.area === null ? null : parseArea(value.area);
  const cover = value.cover === null ? null : parseCover(value.cover);
  if ((value.area !== null && !area) || (value.cover !== null && !cover)) return null;

  return { number: parseNumber(value.number), slug, title, summary, publishedAt, area, cover, facts: parseFacts(value.facts) };
}

function parseUpcoming(value: unknown): Upcoming | null {
  if (!isObj(value)) return null;
  const title = str(value.title);
  const summary = str(value.summary);
  const publishedAt = str(value.published_at);
  if (!title || summary === null || !publishedAt || Number.isNaN(Date.parse(publishedAt))) return null;

  const area = value.area === null ? null : parseArea(value.area);
  const cover = value.cover === null ? null : parseCover(value.cover);
  if ((value.area !== null && !area) || (value.cover !== null && !cover)) return null;

  return { number: parseNumber(value.number), title, summary, publishedAt, area, cover };
}

function parseArticle(value: unknown): Article | null {
  const summary = parseSummary(value);
  if (!summary || !isObj(value)) return null;
  const bodyHtml = str(value.body_html);
  if (bodyHtml === null || !isObj(value.translations) || !isObj(value.seo)) return null;
  const seoTitle = str(value.seo.title);
  const seoDescription = str(value.seo.description);
  if (!seoTitle || seoDescription === null) return null;
  const updatedAt = value.updated_at === null ? null : str(value.updated_at);
  if (updatedAt === null && value.updated_at !== null) return null;

  const translations: Partial<Record<Locale, string>> = {};
  for (const [locale, slug] of Object.entries(value.translations)) {
    if (typeof slug !== "string") return null;
    if (locale === "en" || locale === "pt-br" || locale === "es") translations[locale] = slug;
  }
  return { ...summary, bodyHtml, translations, seo: { title: seoTitle, description: seoDescription }, updatedAt };
}

function parseArticlePage(body: unknown): ArticlePage | null {
  if (!isObj(body) || !isObj(body.meta)) return null;
  const items = list(body.data, parseSummary);
  const { current_page: page, last_page: lastPage, total } = body.meta;
  if (!items || typeof page !== "number" || typeof lastPage !== "number" || typeof total !== "number") return null;
  return { items, page, lastPage, total };
}

/** Optional text: empty or not a string means none. */
function optionalText(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function parseGenres(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((genre): genre is string => typeof genre === "string" && genre.trim() !== "").slice(0, 2);
}

function parseTranslations(value: unknown): Partial<Record<Locale, string>> | null {
  if (!isObj(value)) return null;
  const translations: Partial<Record<Locale, string>> = {};
  for (const [locale, slug] of Object.entries(value)) {
    if (typeof slug !== "string") return null;
    if (locale === "en" || locale === "pt-br" || locale === "es") translations[locale] = slug;
  }
  return translations;
}

/** Ids are the API's: lowercase words and hyphens, safe in a URL fragment. */
const SECTION_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function parseHeading(value: unknown): { id: string; title: string } | null {
  if (!isObj(value)) return null;
  const id = str(value.id);
  const title = str(value.title);
  return id && SECTION_ID.test(id) && title ? { id, title } : null;
}

/** A malformed entry is left out of the contents; the text itself still shows. */
function parseToc(value: unknown): TocEntry[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const heading = parseHeading(item);
    if (!heading || !isObj(item)) return [];
    const children = Array.isArray(item.children) ? item.children.flatMap((child) => parseHeading(child) ?? []) : [];
    return [{ ...heading, children }];
  });
}

function parseWalkthroughFields(value: unknown): Omit<WalkthroughSummary, "slug"> | null {
  if (!isObj(value)) return null;
  const title = str(value.title);
  const summary = str(value.summary);
  const publishedAt = str(value.published_at);
  if (!title || summary === null || !publishedAt || Number.isNaN(Date.parse(publishedAt))) return null;
  const cover = value.cover === null ? null : parseCover(value.cover);
  if (value.cover !== null && !cover) return null;

  return {
    number: parseNumber(value.number),
    title,
    summary,
    publishedAt,
    cover,
    platform: optionalText(value.platform),
    genres: parseGenres(value.genres),
  };
}

function parseWalkthroughSummary(value: unknown): WalkthroughSummary | null {
  const fields = parseWalkthroughFields(value);
  const slug = isObj(value) ? str(value.slug) : null;
  return fields && slug ? { ...fields, slug } : null;
}

function parseUpcomingWalkthrough(value: unknown): UpcomingWalkthrough | null {
  return parseWalkthroughFields(value);
}

function parseWalkthrough(value: unknown): Walkthrough | null {
  const summary = parseWalkthroughSummary(value);
  if (!summary || !isObj(value) || !isObj(value.game) || !isObj(value.seo)) return null;
  const bodyHtml = str(value.body_html);
  const translations = parseTranslations(value.translations);
  const seoTitle = str(value.seo.title);
  const seoDescription = str(value.seo.description);
  if (bodyHtml === null || !translations || !seoTitle || seoDescription === null) return null;
  const updatedAt = value.updated_at === null ? null : str(value.updated_at);
  if (updatedAt === null && value.updated_at !== null) return null;

  const game: Game = {
    platform: optionalText(value.game.platform),
    genres: parseGenres(value.game.genres),
    developer: optionalText(value.game.developer),
    publisher: optionalText(value.game.publisher),
    releaseYear: parseNumber(value.game.release_year),
    franchise: optionalText(value.game.franchise),
    alternativeNames: optionalText(value.game.alternative_names),
  };
  // A full walkthrough sends its platform and genres only inside game.
  return {
    ...summary,
    platform: game.platform,
    genres: game.genres,
    game,
    bodyHtml,
    toc: parseToc(value.toc),
    translations,
    seo: { title: seoTitle, description: seoDescription },
    updatedAt,
  };
}

function parseWalkthroughPage(body: unknown): WalkthroughPage | null {
  if (!isObj(body) || !isObj(body.meta)) return null;
  const items = list(body.data, parseWalkthroughSummary);
  const { current_page: page, last_page: lastPage, total } = body.meta;
  // No platforms given (an older API) is none to filter by; malformed ones are an error.
  const platforms = body.meta.platforms === undefined ? [] : list(body.meta.platforms, parseFilterCount);
  const published = body.meta.published === undefined ? total : count(body.meta.published);
  if (!items || !platforms || typeof page !== "number" || typeof lastPage !== "number" || typeof total !== "number") return null;
  if (typeof published !== "number") return null;
  return { items, page, lastPage, total, platforms, published };
}

function parseReviewFacts(value: unknown): ReviewFacts | null {
  if (!isObj(value)) return null;
  const game = str(value.game);
  if (!game) return null;
  return {
    game,
    platform: optionalText(value.platform),
    genre: optionalText(value.genre),
    release: typeof value.release === "string" && /^\d{4}(-\d{2}-\d{2})?$/.test(value.release) ? value.release : null,
    developer: optionalText(value.developer),
    publisher: optionalText(value.publisher),
    product: optionalText(value.product),
    format: optionalText(value.format),
  };
}

function parseReviewFields(value: unknown): Omit<UpcomingReview, "publishedAt"> | null {
  if (!isObj(value)) return null;
  const title = str(value.title);
  const summary = str(value.summary);
  if (!title || summary === null || !isReviewCategory(value.category)) return null;
  const cover = value.cover === null ? null : parseCover(value.cover);
  if (value.cover !== null && !cover) return null;
  const facts = parseReviewFacts(value.facts);
  if (!facts) return null;
  return { number: parseNumber(value.number), category: value.category, title, summary, cover, facts };
}

function parseReviewSummary(value: unknown): ReviewSummary | null {
  const fields = parseReviewFields(value);
  if (!fields || !isObj(value)) return null;
  const slug = str(value.slug);
  const verdict = str(value.verdict);
  const publishedAt = str(value.published_at);
  if (!slug || verdict === null || !publishedAt || Number.isNaN(Date.parse(publishedAt))) return null;
  return { ...fields, slug, verdict, publishedAt };
}

function parseReview(value: unknown): Review | null {
  const summary = parseReviewSummary(value);
  if (!summary || !isObj(value) || !isObj(value.seo)) return null;
  const bodyHtml = str(value.body_html);
  const translations = parseTranslations(value.translations);
  const seoTitle = str(value.seo.title);
  const seoDescription = str(value.seo.description);
  if (bodyHtml === null || !translations || !seoTitle || seoDescription === null) return null;
  const updatedAt = value.updated_at === null ? null : str(value.updated_at);
  if (updatedAt === null && value.updated_at !== null) return null;
  return { ...summary, bodyHtml, translations, seo: { title: seoTitle, description: seoDescription }, updatedAt };
}

function parseReviewPage(body: unknown): ReviewPage | null {
  if (!isObj(body) || !isObj(body.meta)) return null;
  const items = list(body.data, parseReviewSummary);
  const { current_page: page, last_page: lastPage, total } = body.meta;
  if (!items || typeof page !== "number" || typeof lastPage !== "number" || typeof total !== "number") return null;
  const counts = Array.isArray(body.meta.categories) ? body.meta.categories : [];
  const categories = REVIEW_CATEGORIES.map((category) => {
    const found = counts.find((c): c is Record<string, unknown> => isObj(c) && c.category === category);
    return {
      category,
      published: found && typeof found.published === "number" ? found.published : 0,
      scheduled: found?.scheduled === true,
    };
  });
  return { items, page, lastPage, total, categories };
}
