import { describe, expect, it, vi } from "vitest";
import { getWalkthrough, listUpcomingWalkthroughs, listWalkthroughs } from "./content-api";

const baseUrl = "http://api.test";

function respond(status: number, body: unknown) {
  return vi.fn(async (url: URL) => {
    void url;
    return new Response(JSON.stringify(body), { status });
  });
}

const summary = {
  number: 1,
  slug: "the-guide",
  locale: "en",
  title: "The guide",
  summary: "A synopsis",
  published_at: "2026-12-10T12:00:00+00:00",
  cover: null,
  platform: "PlayStation",
  genres: ["RPG", "Adventure"],
};

const { platform, genres, ...withoutCardFields } = summary;
const walkthrough = {
  ...withoutCardFields,
  game: {
    platform,
    genres,
    developer: "Square",
    publisher: null,
    release_year: 1995,
    franchise: null,
    alternative_names: "",
  },
  body: "## Start",
  body_html: '<h2 id="start">Start</h2>',
  toc: [{ id: "start", title: "Start", children: [{ id: "town", title: "Town" }] }],
  seo: { title: "The guide", description: "A synopsis" },
  updated_at: null,
  translations: { en: "the-guide", es: "la-guia" },
};

describe("listWalkthroughs", () => {
  it("asks for the language and page, and reads the cards", async () => {
    const fetchFn = respond(200, { data: [summary], meta: { current_page: 2, last_page: 2, per_page: 12, total: 13 } });
    const result = await listWalkthroughs("pt-br", { page: 2, perPage: 12 }, { baseUrl, fetchFn });

    expect(String(fetchFn.mock.calls[0][0])).toBe("http://api.test/api/v1/pt-br/walkthroughs?page=2&per_page=12");
    expect(result).toEqual({
      kind: "ok",
      data: {
        items: [
          {
            number: 1,
            slug: "the-guide",
            title: "The guide",
            summary: "A synopsis",
            publishedAt: summary.published_at,
            cover: null,
            platform: "PlayStation",
            genres: ["RPG", "Adventure"],
          },
        ],
        page: 2,
        lastPage: 2,
        total: 13,
        platforms: [],
        published: 13,
      },
    });
  });

  it("asks for the words searched for too", async () => {
    const fetchFn = respond(200, { data: [summary], meta: { current_page: 1, last_page: 1, per_page: 12, total: 1, platforms: [], published: 0 } });
    await listWalkthroughs("en", { platform: "snes", q: "chrono" }, { baseUrl, fetchFn });
    expect(String(fetchFn.mock.calls[0][0])).toBe("http://api.test/api/v1/en/walkthroughs?platform=snes&q=chrono");
  });

  it("asks for the platforms chosen, and reads every platform with its count", async () => {
    const platforms = [{ slug: "super-nintendo", name: "Super Nintendo", published: 2 }];
    const fetchFn = respond(200, { data: [summary], meta: { current_page: 1, last_page: 1, per_page: 12, total: 1, platforms, published: 5 } });
    const result = await listWalkthroughs("en", { platform: "playstation-2,super-nintendo" }, { baseUrl, fetchFn });
    expect(String(fetchFn.mock.calls[0][0])).toBe("http://api.test/api/v1/en/walkthroughs?platform=playstation-2%2Csuper-nintendo");
    expect(result.kind === "ok" && result.data).toMatchObject({ platforms, published: 5 });

    const malformed = { ...platforms[0], published: "2" };
    const bad = respond(200, { data: [summary], meta: { current_page: 1, last_page: 1, per_page: 12, total: 1, platforms: [malformed] } });
    expect(await listWalkthroughs("en", {}, { baseUrl, fetchFn: bad })).toEqual({ kind: "error" });
  });

  it("keeps at most two genres and reads an odd platform as none", async () => {
    const fetchFn = respond(200, { data: [{ ...summary, platform: 7, genres: ["A", 3, "", "B", "C"] }], meta: { current_page: 1, last_page: 1, per_page: 12, total: 1 } });
    const result = await listWalkthroughs("en", {}, { baseUrl, fetchFn });
    expect(result.kind === "ok" && result.data.items[0]).toMatchObject({ platform: null, genres: ["A", "B"] });
  });

  it("treats a 422 as not found and a malformed list as an error", async () => {
    expect(await listWalkthroughs("en", { page: 9 }, { baseUrl, fetchFn: respond(422, {}) })).toEqual({ kind: "not-found" });
    expect(await listWalkthroughs("en", {}, { baseUrl, fetchFn: respond(200, { data: [{ title: "x" }], meta: {} }) })).toEqual({ kind: "error" });
  });
});

describe("getWalkthrough", () => {
  it("returns the game, contents and slug in each language", async () => {
    const result = await getWalkthrough("en", "the-guide", { baseUrl, fetchFn: respond(200, { data: walkthrough }) });
    expect(result.kind === "ok" && result.data).toMatchObject({
      platform: "PlayStation",
      genres: ["RPG", "Adventure"],
      game: { developer: "Square", publisher: null, releaseYear: 1995, franchise: null, alternativeNames: null },
      toc: [{ id: "start", title: "Start", children: [{ id: "town", title: "Town" }] }],
      bodyHtml: '<h2 id="start">Start</h2>',
      translations: { en: "the-guide", es: "la-guia" },
    });
  });

  it("leaves out contents entries with an unsafe id", async () => {
    const toc = [
      { id: "ok", title: "Ok", children: [{ id: "x\" onclick=\"y", title: "Bad" }, { id: "fine", title: "Fine" }] },
      { id: "javascript:alert(1)", title: "Bad", children: [] },
    ];
    const result = await getWalkthrough("en", "the-guide", { baseUrl, fetchFn: respond(200, { data: { ...walkthrough, toc } }) });
    expect(result.kind === "ok" && result.data.toc).toEqual([{ id: "ok", title: "Ok", children: [{ id: "fine", title: "Fine" }] }]);
  });

  it("does not call the API for a malformed slug, and needs the body and game", async () => {
    const fetchFn = respond(200, { data: walkthrough });
    expect(await getWalkthrough("en", "../x", { baseUrl, fetchFn })).toEqual({ kind: "not-found" });
    expect(fetchFn).not.toHaveBeenCalled();
    expect(await getWalkthrough("en", "x", { baseUrl, fetchFn: respond(200, { data: { ...walkthrough, game: null } }) })).toEqual({ kind: "error" });
    expect(await getWalkthrough("en", "x", { baseUrl, fetchFn: respond(404, {}) })).toEqual({ kind: "not-found" });
  });
});

describe("listUpcomingWalkthroughs", () => {
  it("reads the teasers, which have no slug", async () => {
    const { slug, ...teaser } = summary;
    void slug;
    const fetchFn = respond(200, { data: [teaser] });
    const result = await listUpcomingWalkthroughs("es", { baseUrl, fetchFn });
    expect(String(fetchFn.mock.calls[0][0])).toBe("http://api.test/api/v1/es/upcoming/walkthroughs");
    expect(result.kind === "ok" && result.data[0]).toMatchObject({ title: "The guide", platform: "PlayStation" });
  });
});
