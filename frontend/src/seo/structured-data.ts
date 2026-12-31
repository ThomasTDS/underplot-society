import { htmlLang, type Locale } from "@/i18n/config";
import type { Article, Cover, Review, Walkthrough } from "@/lib/content-api";
import type { SiteConfig } from "./config";
import { SITE_NAME } from "./metadata";

/**
 * schema.org data (JSON-LD) for search engines: what each page is, in a form they read
 * without guessing. Only with a site URL, since every link in it must be absolute.
 * The site signs every text, so author and publisher are the site itself.
 */
export type StructuredData = Record<string, unknown>;

function organization(origin: URL): StructuredData {
  return { "@type": "Organization", name: SITE_NAME, url: new URL("/", origin).href, logo: new URL("/icon.png", origin).href };
}

function image(cover: Cover | null, origin: URL): string[] | undefined {
  return cover ? [new URL(cover.url, origin).href] : undefined;
}

/** The fields an article, a walkthrough and a review share. */
function writing(
  origin: URL,
  lang: Locale,
  path: string,
  page: { title: string; seo: { description: string }; cover: Cover | null; publishedAt: string; updatedAt: string | null },
): StructuredData {
  const url = new URL(path, origin).href;
  return {
    url,
    mainEntityOfPage: url,
    inLanguage: htmlLang[lang],
    description: page.seo.description,
    image: image(page.cover, origin),
    datePublished: page.publishedAt,
    dateModified: page.updatedAt ?? page.publishedAt,
    author: organization(origin),
    publisher: organization(origin),
  };
}

export function websiteData(site: SiteConfig, lang: Locale): StructuredData | null {
  if (!site.url) return null;
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: new URL(`/${lang}`, site.url).href,
    inLanguage: htmlLang[lang],
    publisher: organization(site.url),
  };
}

export function articleData(site: SiteConfig, lang: Locale, article: Article): StructuredData | null {
  if (!site.url) return null;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    ...writing(site.url, lang, `/${lang}/articles/${article.slug}`, article),
    articleSection: article.area?.name,
  };
}

/** A walkthrough is an article about one game. */
export function walkthroughData(site: SiteConfig, lang: Locale, walkthrough: Walkthrough): StructuredData | null {
  if (!site.url) return null;
  const { game } = walkthrough;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: walkthrough.title,
    ...writing(site.url, lang, `/${lang}/walkthroughs/${walkthrough.slug}`, walkthrough),
    about: {
      "@type": "VideoGame",
      name: walkthrough.title,
      gamePlatform: game.platform ?? undefined,
      genre: game.genres.length > 0 ? game.genres : undefined,
      author: game.developer ? { "@type": "Organization", name: game.developer } : undefined,
      publisher: game.publisher ? { "@type": "Organization", name: game.publisher } : undefined,
      datePublished: game.releaseYear ? String(game.releaseYear) : undefined,
    },
  };
}

/** A review of a video game, or of a card game or tabletop RPG (a Game). No score: the site gives none. */
export function reviewData(site: SiteConfig, lang: Locale, review: Review): StructuredData | null {
  if (!site.url) return null;
  const { facts } = review;
  return {
    "@context": "https://schema.org",
    "@type": "Review",
    name: review.title,
    ...writing(site.url, lang, `/${lang}/reviews/${review.category}/${review.slug}`, review),
    reviewBody: review.verdict,
    itemReviewed: {
      "@type": review.category === "videogames" ? "VideoGame" : "Game",
      name: facts.product ? `${facts.game}: ${facts.product}` : facts.game,
      gamePlatform: facts.platform ?? undefined,
      genre: facts.genre ?? undefined,
      author: facts.developer ? { "@type": "Organization", name: facts.developer } : undefined,
      publisher: facts.publisher ? { "@type": "Organization", name: facts.publisher } : undefined,
      datePublished: facts.release ?? undefined,
    },
  };
}

/**
 * The data as the text of a <script type="application/ld+json">. "<" is escaped, so no
 * text from the panel can close the script element.
 */
export function serializeStructuredData(data: StructuredData): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
