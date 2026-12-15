import { expect, test } from "@playwright/test";
import { HealthApi } from "../../api/HealthApi";
import { AREAS, ARTICLE, ARTICLES, ContentApi, HEALTH, UPCOMING, UPCOMING_WALKTHROUGHS, WALKTHROUGH, WALKTHROUGHS } from "../../api/ContentApi";
import { documentedStatuses, expectDocumented } from "../../api/contract";
import { samples, walkthroughSamples } from "../../support/content";
import { locales } from "../../support/locales";

/**
 * Item 13.1: every answer of the public API, as the running stack sends it, matches
 * backend/openapi.json: its status is documented for the operation and its body
 * has the documented shape, with no undocumented fields.
 *
 * Not covered here: 429 (the local stack raises the limit to 1000 a minute; the
 * backend's feature tests cover it) and the health check's 503 (@db-down tests).
 */

test.describe("the API matches openapi.json", () => {
  for (const locale of locales) {
    test(`areas, article list and article (${locale})`, { tag: "@smoke" }, async ({ request }) => {
      const api = new ContentApi(request);

      const areas = (await expectDocumented(await api.areas(locale), AREAS)) as { data: unknown[] };
      expect(areas.data.length).toBeGreaterThan(0);

      const list = (await expectDocumented(await api.articles(locale), ARTICLES)) as { data: { slug: string }[] };
      expect(list.data.map((a) => a.slug)).toContain(samples[locale].slug);

      await expectDocumented(await api.articles(locale, { area: samples[locale].areaSlug, page: 1, per_page: 2 }), ARTICLES);
      await expectDocumented(await api.article(locale, samples[locale].slug), ARTICLE);
      await expectDocumented(await api.upcoming(locale), UPCOMING);
    });

    test(`walkthrough list, walkthrough and coming soon (${locale})`, { tag: "@smoke" }, async ({ request }) => {
      const api = new ContentApi(request);

      const list = (await expectDocumented(await api.walkthroughs(locale), WALKTHROUGHS)) as { data: { slug: string }[] };
      expect(list.data.map((w) => w.slug)).toContain(walkthroughSamples[locale].slug);

      await expectDocumented(await api.walkthroughs(locale, { page: 1, per_page: 2 }), WALKTHROUGHS);
      const guide = (await expectDocumented(await api.walkthrough(locale, walkthroughSamples[locale].slug), WALKTHROUGH)) as {
        data: { toc: unknown[] };
      };
      expect(guide.data.toc.length).toBeGreaterThan(0);
      await expectDocumented(await api.upcomingWalkthroughs(locale), UPCOMING_WALKTHROUGHS);
    });
  }

  test("a page past the last one is an empty list, not an error", async ({ request }) => {
    const body = (await expectDocumented(await new ContentApi(request).articles("en", { page: 9999 }), ARTICLES)) as {
      data: unknown[];
    };
    expect(body.data).toEqual([]);
  });

  for (const [name, call, path] of [
    ["an unknown language", (api: ContentApi) => api.areas("xx"), AREAS],
    ["an unknown language, coming soon", (api: ContentApi) => api.upcoming("xx"), UPCOMING],
    ["an unknown article", (api: ContentApi) => api.article("en", "no-such-article"), ARTICLE],
    ["a malformed slug", (api: ContentApi) => api.article("en", "Not_A-Slug"), ARTICLE],
    ["an unknown language, walkthroughs", (api: ContentApi) => api.walkthroughs("xx"), WALKTHROUGHS],
    ["an unknown language, walkthroughs coming soon", (api: ContentApi) => api.upcomingWalkthroughs("xx"), UPCOMING_WALKTHROUGHS],
    ["an unknown walkthrough", (api: ContentApi) => api.walkthrough("en", "no-such-walkthrough"), WALKTHROUGH],
  ] as const) {
    test(`404 for ${name}`, async ({ request }) => {
      const response = await call(new ContentApi(request));
      expect(response.status()).toBe(404);
      await expectDocumented(response, path);
    });
  }

  for (const [name, query] of [
    ["a page size over the limit", { per_page: 999 }],
    ["a page that is not a number", { page: "two" }],
    ["an area that does not exist", { area: "no-such-area" }],
  ] as const) {
    test(`422 for ${name}`, async ({ request }) => {
      const response = await new ContentApi(request).articles("en", query);
      expect(response.status()).toBe(422);
      await expectDocumented(response, ARTICLES);
    });
  }

  for (const [name, query] of [
    ["a walkthrough page size over the limit", { per_page: 999 }],
    ["a walkthrough page that is not a number", { page: "two" }],
  ] as const) {
    test(`422 for ${name}`, async ({ request }) => {
      const response = await new ContentApi(request).walkthroughs("en", query);
      expect(response.status()).toBe(422);
      await expectDocumented(response, WALKTHROUGHS);
    });
  }

  test("an unchanged answer is a 304 with no body, through its ETag", async ({ request }) => {
    const api = new ContentApi(request);
    const first = await api.areas("en");
    const etag = first.headers()["etag"];
    expect(etag).toBeTruthy();

    const again = await api.areas("en", { "If-None-Match": etag });
    expect(again.status()).toBe(304);
    expect(await again.body()).toHaveLength(0);
  });

  test("the health check", async ({ request }) => {
    await expectDocumented(await new HealthApi(request).check(), HEALTH);
  });

  test("the checks above can fail: an undocumented field or status is caught", async ({ request }) => {
    const response = await new ContentApi(request).areas("en");
    const withExtra = {
      ...response,
      status: () => 200,
      headers: () => response.headers(),
      json: async () => ({ ...(await response.json()), undocumented: true }),
    } as typeof response;
    await expect(expectDocumented(withExtra, AREAS)).rejects.toThrow(/must NOT have additional properties/);

    const unexpected = { ...withExtra, status: () => 418 } as typeof response;
    await expect(expectDocumented(unexpected, AREAS)).rejects.toThrow(/does not document/);
  });

  test("every documented status of the content API is exercised, except 429", () => {
    expect(documentedStatuses(AREAS).sort()).toEqual(["200", "404", "429"]);
    expect(documentedStatuses(ARTICLES).sort()).toEqual(["200", "404", "422", "429"]);
    expect(documentedStatuses(ARTICLE).sort()).toEqual(["200", "404", "429"]);
    expect(documentedStatuses(UPCOMING).sort()).toEqual(["200", "404", "429"]);
    expect(documentedStatuses(WALKTHROUGHS).sort()).toEqual(["200", "404", "422", "429"]);
    expect(documentedStatuses(WALKTHROUGH).sort()).toEqual(["200", "404", "429"]);
    expect(documentedStatuses(UPCOMING_WALKTHROUGHS).sort()).toEqual(["200", "404", "429"]);
  });
});
