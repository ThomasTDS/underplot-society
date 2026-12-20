import { describe, expect, it, vi } from "vitest";
import { getReview, isReviewCategory, listReviews } from "./content-api";

const baseUrl = "http://api.test";

function respond(status: number, body: unknown) {
  return vi.fn(async (url: URL) => {
    void url;
    return new Response(JSON.stringify(body), { status });
  });
}

const summary = {
  number: 2,
  category: "cardgame",
  slug: "the-review",
  locale: "en",
  title: "The review",
  summary: "What it is about",
  published_at: "2026-12-10T12:00:00+00:00",
  cover: null,
  label: "Magic: The Gathering",
};

const review = {
  ...summary,
  details: {
    platform: null,
    genres: [],
    developer: null,
    card_game: "Magic: The Gathering",
    card_set: "Alpha",
    rpg_system: null,
    publisher: null,
    release_year: null,
  },
  body: "Text",
  body_html: "<p>Text</p>",
  seo: { title: "The review", description: "What it is about" },
  updated_at: null,
  translations: { en: "the-review", es: "la-resena" },
};

describe("reviews", () => {
  it("lists one category's reviews", async () => {
    const fetchFn = respond(200, { data: [summary], meta: { current_page: 1, last_page: 1, per_page: 12, total: 1 } });

    const result = await listReviews("en", { category: "cardgame", page: 2 }, { baseUrl, fetchFn });

    expect(String(fetchFn.mock.calls[0]?.[0])).toBe("http://api.test/api/v1/en/reviews?category=cardgame&page=2");
    expect(result).toEqual({
      kind: "ok",
      data: {
        items: [{ number: 2, category: "cardgame", slug: "the-review", title: "The review", summary: "What it is about", publishedAt: summary.published_at, cover: null, label: "Magic: The Gathering" }],
        page: 1,
        lastPage: 1,
        total: 1,
      },
    });
  });

  it("reads a review with its details", async () => {
    const result = await getReview("en", "the-review", { baseUrl, fetchFn: respond(200, { data: review }) });

    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(result.data.details).toEqual({
      platform: null,
      genres: [],
      developer: null,
      cardGame: "Magic: The Gathering",
      cardSet: "Alpha",
      rpgSystem: null,
      publisher: null,
      releaseYear: null,
    });
    expect(result.data.translations).toEqual({ en: "the-review", es: "la-resena" });
  });

  it("refuses an unknown category and a malformed slug", async () => {
    const fetchFn = respond(200, { data: { ...review, category: "movies" } });
    expect((await getReview("en", "the-review", { baseUrl, fetchFn })).kind).toBe("error");
    expect(await getReview("en", "Bad_Slug", { baseUrl, fetchFn })).toEqual({ kind: "not-found" });
    expect(isReviewCategory("rpg")).toBe(true);
    expect(isReviewCategory("movies")).toBe(false);
  });
});
