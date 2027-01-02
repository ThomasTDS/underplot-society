import { describe, expect, it, vi } from "vitest";
import { getReview, getUpcomingReview, isReviewCategory, listReviews } from "./content-api";

const baseUrl = "http://api.test";

function respond(status: number, body: unknown) {
  return vi.fn(async (url: URL) => {
    void url;
    return new Response(JSON.stringify(body), { status });
  });
}

const facts = {
  game: "Magic: The Gathering",
  platform: null,
  genre: null,
  release: "1993-08-05",
  developer: null,
  publisher: "Wizards of the Coast",
  product: "Alpha",
  format: "",
};

const summary = {
  number: 2,
  category: "card-games",
  slug: "the-review",
  locale: "en",
  title: "The review",
  summary: "What it is about",
  verdict: "Worth it.",
  published_at: "2026-12-10T12:00:00+00:00",
  cover: { url: "https://cdn.test/c.webp", alt: "A card", width: 800, height: 500, credit: "Wizards" },
  facts,
};

const review = {
  ...summary,
  body: "Text",
  body_html: "<p>Text</p>",
  seo: { title: "The review", description: "What it is about" },
  updated_at: null,
  translations: { en: "the-review", es: "la-resena" },
};

const categories = [
  { category: "videogames", published: 0, scheduled: true },
  { category: "card-games", published: 1, scheduled: false },
];

describe("reviews", () => {
  it("asks for the words searched for too", async () => {
    const fetchFn = respond(200, { data: [summary], meta: { current_page: 1, last_page: 1, per_page: 12, total: 1, categories } });
    await listReviews("en", { categories: ["card-games"], q: "sorcery" }, { baseUrl, fetchFn });
    expect(String(fetchFn.mock.calls[0]?.[0])).toBe("http://api.test/api/v1/en/reviews?category=card-games&q=sorcery");
  });

  it("lists one kind's reviews with every kind's counts", async () => {
    const fetchFn = respond(200, { data: [summary], meta: { current_page: 1, last_page: 1, per_page: 12, total: 1, categories } });

    const result = await listReviews("en", { categories: ["card-games"], page: 2 }, { baseUrl, fetchFn });

    expect(String(fetchFn.mock.calls[0]?.[0])).toBe("http://api.test/api/v1/en/reviews?category=card-games&page=2");
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(result.data.items[0]).toMatchObject({ category: "card-games", verdict: "Worth it.", cover: { credit: "Wizards" } });
    // An empty entry is null; a kind the API left out counts nothing.
    expect(result.data.items[0].facts).toEqual({ ...facts, format: null });
    expect(result.data.categories).toEqual([...categories, { category: "tabletop-rpg", published: 0, scheduled: false }]);
  });

  it("reads a review with its text and translations", async () => {
    const result = await getReview("en", "the-review", { baseUrl, fetchFn: respond(200, { data: review }) });

    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(result.data.bodyHtml).toBe("<p>Text</p>");
    expect(result.data.translations).toEqual({ en: "the-review", es: "la-resena" });
  });

  it("drops a release that is neither a year nor a full date", async () => {
    const result = await getReview("en", "the-review", { baseUrl, fetchFn: respond(200, { data: { ...review, facts: { ...facts, release: "03/2024" } } }) });
    expect(result.kind === "ok" && result.data.facts.release).toBeNull();
  });

  it("reads the next scheduled review and when it comes out, or none", async () => {
    const upcoming = { ...summary, slug: undefined, verdict: undefined, published_at: "2027-01-03T11:00:00+00:00" };
    const fetchFn = respond(200, { data: upcoming });
    const result = await getUpcomingReview("en", { baseUrl, fetchFn });
    expect(String(fetchFn.mock.calls[0]?.[0])).toBe("http://api.test/api/v1/en/upcoming/reviews");
    expect(result).toMatchObject({
      kind: "ok",
      data: { title: "The review", category: "card-games", publishedAt: "2027-01-03T11:00:00+00:00" },
    });
    const undated = respond(200, { data: { ...upcoming, published_at: undefined } });
    expect((await getUpcomingReview("en", { baseUrl, fetchFn: undated })).kind).toBe("error");

    expect(await getUpcomingReview("en", { baseUrl, fetchFn: respond(200, { data: null }) })).toEqual({ kind: "ok", data: null });
  });

  it("refuses an unknown kind, a missing game and a malformed slug", async () => {
    const fetchFn = respond(200, { data: { ...review, category: "movies" } });
    expect((await getReview("en", "the-review", { baseUrl, fetchFn })).kind).toBe("error");
    const noGame = respond(200, { data: { ...review, facts: { ...facts, game: "" } } });
    expect((await getReview("en", "the-review", { baseUrl, fetchFn: noGame })).kind).toBe("error");
    expect(await getReview("en", "Bad_Slug", { baseUrl, fetchFn })).toEqual({ kind: "not-found" });
    expect(isReviewCategory("tabletop-rpg")).toBe(true);
    expect(isReviewCategory("rpg")).toBe(false);
  });
});
