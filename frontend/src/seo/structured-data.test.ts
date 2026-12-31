import { describe, expect, it } from "vitest";
import type { Article, Review, Walkthrough } from "@/lib/content-api";
import { siteConfigFrom } from "./config";
import { articleData, reviewData, serializeStructuredData, walkthroughData, websiteData } from "./structured-data";

const site = siteConfigFrom({ SITE_URL: "https://underplotsociety.com.br", SITE_INDEXING: "on" });
const noUrl = siteConfigFrom({});
const cover = { url: "/storage/media/a.webp", alt: "Art", width: 1200, height: 800 };
const seo = { title: "SEO title", description: "SEO description" };

const article: Article = {
  number: 3,
  slug: "origin",
  title: "The origin",
  summary: "Summary",
  publishedAt: "2026-12-01T11:00:00Z",
  area: { slug: "history", name: "History" },
  cover,
  facts: [],
  bodyHtml: "<p>Body</p>",
  translations: { en: "origin" },
  seo,
  updatedAt: null,
};

const walkthrough: Walkthrough = {
  number: 1,
  slug: "chrono-trigger",
  title: "Chrono Trigger",
  summary: "Synopsis",
  publishedAt: "2026-12-02T11:00:00Z",
  cover: null,
  platform: "DS",
  genres: ["JRPG"],
  game: { platform: "DS", genres: ["JRPG"], developer: "Square Enix", publisher: null, releaseYear: 2008, franchise: null, alternativeNames: null },
  bodyHtml: "",
  toc: [],
  translations: {},
  seo,
  updatedAt: "2026-12-03T11:00:00Z",
};

const facts = { game: "Tormenta20", platform: null, genre: null, release: "2024", developer: null, publisher: "Jambô Editora", product: "Jogo do Ano", format: null };
const review: Review = {
  number: 5,
  category: "tabletop-rpg",
  slug: "tormenta20",
  title: "Tormenta20 review",
  summary: "Summary",
  verdict: "A solid book.",
  publishedAt: "2026-12-31T11:00:00Z",
  cover,
  facts,
  bodyHtml: "",
  translations: {},
  seo,
  updatedAt: null,
};

describe("structured data", () => {
  it("is left out without a site URL, since its links must be absolute", () => {
    expect(websiteData(noUrl, "en")).toBeNull();
    expect(articleData(noUrl, "en", article)).toBeNull();
    expect(walkthroughData(noUrl, "en", walkthrough)).toBeNull();
    expect(reviewData(noUrl, "en", review)).toBeNull();
  });

  it("describes an article, in the page's language, signed by the site", () => {
    const data = articleData(site, "pt-br", { ...article, slug: "origem" })!;
    expect(data).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: "The origin",
      url: "https://underplotsociety.com.br/pt-br/articles/origem",
      mainEntityOfPage: "https://underplotsociety.com.br/pt-br/articles/origem",
      inLanguage: "pt-BR",
      description: "SEO description",
      image: ["https://underplotsociety.com.br/storage/media/a.webp"],
      datePublished: "2026-12-01T11:00:00Z",
      dateModified: "2026-12-01T11:00:00Z",
      articleSection: "History",
      author: { "@type": "Organization", name: "Underplot Society", url: "https://underplotsociety.com.br/" },
      publisher: { "@type": "Organization", name: "Underplot Society", logo: "https://underplotsociety.com.br/icon.png" },
    });
  });

  it("describes a walkthrough as an article about its game", () => {
    const data = walkthroughData(site, "en", walkthrough)!;
    expect(data).toMatchObject({
      "@type": "Article",
      url: "https://underplotsociety.com.br/en/walkthroughs/chrono-trigger",
      dateModified: "2026-12-03T11:00:00Z",
      about: { "@type": "VideoGame", name: "Chrono Trigger", gamePlatform: "DS", genre: ["JRPG"], datePublished: "2008", author: { name: "Square Enix" } },
    });
    expect(data.image).toBeUndefined();
    expect((data.about as Record<string, unknown>).publisher).toBeUndefined();
  });

  it("describes a review with the item reviewed: a Game, or a VideoGame", () => {
    const data = reviewData(site, "en", review)!;
    expect(data).toMatchObject({
      "@type": "Review",
      name: "Tormenta20 review",
      url: "https://underplotsociety.com.br/en/reviews/tabletop-rpg/tormenta20",
      reviewBody: "A solid book.",
      itemReviewed: { "@type": "Game", name: "Tormenta20: Jogo do Ano", publisher: { name: "Jambô Editora" }, datePublished: "2024" },
    });
    expect(data).not.toHaveProperty("reviewRating");

    const game = reviewData(site, "en", { ...review, category: "videogames", facts: { ...facts, product: null, platform: "PC" } })!;
    expect(game.itemReviewed).toMatchObject({ "@type": "VideoGame", name: "Tormenta20", gamePlatform: "PC" });
  });

  it("describes the site on the home page", () => {
    expect(websiteData(site, "es")).toMatchObject({ "@type": "WebSite", name: "Underplot Society", url: "https://underplotsociety.com.br/es", inLanguage: "es" });
  });

  it("never lets text from the panel close the script element", () => {
    const text = serializeStructuredData(articleData(site, "en", { ...article, title: "</script><script>alert(1)</script>" })!);
    expect(text).not.toContain("<");
    expect(JSON.parse(text).headline).toBe("</script><script>alert(1)</script>");
  });
});
