import { describe, expect, it, vi } from "vitest";
import { getArticle, listAreas, listArticles } from "./content-api";

const baseUrl = "http://api.test";

function respond(status: number, body: unknown) {
  return vi.fn(async (url: URL) => {
    void url;
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  });
}

const summary = {
  number: 3,
  slug: "hello",
  locale: "en",
  title: "Hello",
  summary: "Short",
  published_at: "2026-11-18T12:00:00+00:00",
  area: { slug: "tech", name: "Tech" },
  cover: { url: "https://site.test/storage/media/a.webp", alt: "Alt", width: 800, height: 600 },
  facts: [{ label: "Game", value: "Monster Rancher" }],
};

const article = {
  ...summary,
  body: "# Hello",
  body_html: "<h1>Hello</h1>",
  seo: { title: "Hello", description: "Short" },
  updated_at: "2026-11-18T12:00:00+00:00",
  translations: { en: "hello", "pt-br": "ola", es: "hola" },
};

const page = { data: [summary], meta: { current_page: 1, last_page: 2, per_page: 12, total: 13 } };

describe("listArticles", () => {
  it("asks for a shorter first page when told", async () => {
    const fetchFn = respond(200, page);
    await listArticles("en", { first: 11, page: 2 }, { baseUrl, fetchFn });
    expect(String(fetchFn.mock.calls[0][0])).toBe("http://api.test/api/v1/en/articles?first=11&page=2");
  });

  it("asks for the words searched for too", async () => {
    const fetchFn = respond(200, page);
    await listArticles("en", { area: "tech", q: "zelda mask", page: 2 }, { baseUrl, fetchFn });
    expect(String(fetchFn.mock.calls[0][0])).toBe("http://api.test/api/v1/en/articles?area=tech&q=zelda+mask&page=2");
  });

  it("asks for the language, area and page, and returns the parsed page", async () => {
    const fetchFn = respond(200, page);
    const result = await listArticles("pt-br", { area: "tech", page: 2 }, { baseUrl, fetchFn });

    expect(fetchFn.mock.calls[0][0].toString()).toBe("http://api.test/api/v1/pt-br/articles?area=tech&page=2");
    expect(result).toEqual({
      kind: "ok",
      data: {
        items: [
          {
            number: 3,
            slug: "hello",
            title: "Hello",
            summary: "Short",
            publishedAt: "2026-11-18T12:00:00+00:00",
            area: { slug: "tech", name: "Tech" },
            cover: { url: "https://site.test/storage/media/a.webp", alt: "Alt", width: 800, height: 600 },
            facts: [{ label: "Game", value: "Monster Rancher" }],
          },
        ],
        page: 1,
        lastPage: 2,
        total: 13,
      },
    });
  });

  it("accepts articles without area or cover", async () => {
    const result = await listArticles("en", {}, { baseUrl, fetchFn: respond(200, { ...page, data: [{ ...summary, area: null, cover: null }] }) });
    expect(result.kind === "ok" && result.data.items[0]).toMatchObject({ area: null, cover: null });
  });

  it("reads a missing or odd number and fact sheet as none, keeping the article", async () => {
    const odd = { ...summary, number: "3", facts: [{ label: "Game" }, "x", { label: "Year", value: "1997" }] };
    const { number, facts, ...older } = summary;
    void number;
    void facts;
    const result = await listArticles("en", {}, { baseUrl, fetchFn: respond(200, { ...page, data: [odd, older] }) });
    expect(result.kind === "ok" && result.data.items).toMatchObject([
      { number: null, facts: [{ label: "Year", value: "1997" }] },
      { number: null, facts: [] },
    ]);
  });

  it("keeps a cover's smaller copies and leaves out odd ones", async () => {
    const variants = [
      { url: "https://site.test/storage/media/a-480.webp", width: 480, height: 360 },
      { url: "javascript:alert(1)", width: 640, height: 480 },
      { url: "https://site.test/storage/media/a-700.webp", width: "700", height: 525 },
    ];
    const result = await listArticles("en", {}, { baseUrl, fetchFn: respond(200, { ...page, data: [{ ...summary, cover: { ...summary.cover, variants } }] }) });
    expect(result.kind === "ok" && result.data.items[0].cover?.variants).toEqual([variants[0]]);
  });

  it.each([404, 422])("treats a %s (unknown area or page) as not found", async (status) => {
    expect(await listArticles("en", {}, { baseUrl, fetchFn: respond(status, {}) })).toEqual({ kind: "not-found" });
  });

  it.each([
    ["a server error", respond(500, page)],
    ["a body that is not JSON", respond(200, "<html>")],
    ["a missing field", respond(200, { ...page, data: [{ ...summary, title: undefined }] })],
    ["a wrong type", respond(200, { ...page, meta: { ...page.meta, total: "13" } })],
    ["a cover with a script URL", respond(200, { ...page, data: [{ ...summary, cover: { ...summary.cover, url: "javascript:alert(1)" } }] })],
    ["a network failure", vi.fn(async () => Promise.reject(new Error("down")))],
  ])("reports %s as an error", async (_, fetchFn) => {
    expect(await listArticles("en", {}, { baseUrl, fetchFn })).toEqual({ kind: "error" });
  });

  it.each([undefined, "", "ftp://api.test", "not a url"])("reports a bad API address (%s) as an error without calling it", async (bad) => {
    const fetchFn = respond(200, page);
    expect(await listArticles("en", {}, { baseUrl: bad, fetchFn })).toEqual({ kind: "error" });
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe("getArticle", () => {
  it("returns the body HTML and the slug in each language", async () => {
    const result = await getArticle("en", "hello", { baseUrl, fetchFn: respond(200, { data: article }) });
    expect(result.kind === "ok" && result.data).toMatchObject({
      bodyHtml: "<h1>Hello</h1>",
      translations: { en: "hello", "pt-br": "ola", es: "hola" },
    });
  });

  it("ignores unknown languages in translations", async () => {
    const result = await getArticle("en", "hello", {
      baseUrl,
      fetchFn: respond(200, { data: { ...article, translations: { en: "hello", fr: "bonjour" } } }),
    });
    expect(result.kind === "ok" && result.data.translations).toEqual({ en: "hello" });
  });

  it.each(["../health", "UPPER", "a/b", "a--b", "x".repeat(201)])("does not call the API for a malformed slug (%s)", async (slug) => {
    const fetchFn = respond(200, { data: article });
    expect(await getArticle("en", slug, { baseUrl, fetchFn })).toEqual({ kind: "not-found" });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("treats a 404 as not found and a body without HTML as an error", async () => {
    expect(await getArticle("en", "x", { baseUrl, fetchFn: respond(404, {}) })).toEqual({ kind: "not-found" });
    expect(await getArticle("en", "x", { baseUrl, fetchFn: respond(200, { data: { ...article, body_html: null } }) })).toEqual({
      kind: "error",
    });
  });
});

describe("listAreas", () => {
  it("returns the areas with their counts, and the count of all articles", async () => {
    const body = { data: [{ slug: "tech", name: "Tecnología" }], meta: { published: 3, areas: { tech: 2 } } };
    const result = await listAreas("es", { baseUrl, fetchFn: respond(200, body) });
    expect(result).toEqual({ kind: "ok", data: { areas: [{ slug: "tech", name: "Tecnología", published: 2 }], published: 3 } });

    const none = respond(200, { data: [], meta: { published: 0, areas: [] } });
    expect(await listAreas("es", { baseUrl, fetchFn: none })).toEqual({ kind: "ok", data: { areas: [], published: 0 } });
  });

  it.each([
    ["an area without a name", { data: [{ slug: "tech" }], meta: { published: 1, areas: { tech: 1 } } }],
    ["an area without a count", { data: [{ slug: "tech", name: "Tecnología" }], meta: { published: 1, areas: {} } }],
    ["a negative count", { data: [{ slug: "tech", name: "Tecnología" }], meta: { published: 1, areas: { tech: -1 } } }],
    ["no counts", { data: [], meta: { published: 0 } }],
    ["no total", { data: [], meta: { areas: [] } }],
  ])("reports %s as an error", async (_, body) => {
    expect(await listAreas("es", { baseUrl, fetchFn: respond(200, body) })).toEqual({ kind: "error" });
  });
});
