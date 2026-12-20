import { describe, expect, it } from "vitest";
import { articleAlternates, reviewAlternates, walkthroughAlternates } from "./article-alternates";

describe("articleAlternates", () => {
  it("links each language to the article's own slug", () => {
    expect(articleAlternates({ en: "hello", "pt-br": "ola", es: "hola" })).toEqual({
      en: "/en/articles/hello",
      "pt-br": "/pt-br/articles/ola",
      es: "/es/articles/hola",
    });
  });

  it("sends a missing language to its article list with the fallback notice", () => {
    expect(articleAlternates({ en: "hello" })).toEqual({
      en: "/en/articles/hello",
      "pt-br": "/pt-br/articles?unavailable=article",
      es: "/es/articles?unavailable=article",
    });
  });
});

describe("walkthroughAlternates", () => {
  it("links to the walkthrough, or to the walkthrough list with the fallback notice", () => {
    expect(walkthroughAlternates({ "pt-br": "o-guia" })).toEqual({
      en: "/en/walkthroughs?unavailable=walkthrough",
      "pt-br": "/pt-br/walkthroughs/o-guia",
      es: "/es/walkthroughs?unavailable=walkthrough",
    });
  });
});

describe("reviewAlternates", () => {
  it("links to the review, or to its category's list with the fallback notice", () => {
    expect(reviewAlternates("tabletop-rpg", { es: "la-resena" })).toEqual({
      en: "/en/reviews/tabletop-rpg?unavailable=review",
      "pt-br": "/pt-br/reviews/tabletop-rpg?unavailable=review",
      es: "/es/reviews/tabletop-rpg/la-resena",
    });
  });
});
