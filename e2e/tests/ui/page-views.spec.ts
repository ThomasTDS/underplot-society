import type { Page } from "@playwright/test";
import { MISSING_ARTICLE } from "../../support/content";
import { canReachBackend, tinker } from "../../support/backend";
import { expect, test } from "../../support/fixtures";

/**
 * Item 10.4: audience metrics without cookies. A person opening a page adds one to
 * that page's total for the day, in the API's database; bots, prefetches and missing
 * articles add nothing, and the browser gets no cookie and loads nothing else.
 *
 * Needs the local Docker stack (skipped with E2E_SEED=0, like the seeding).
 */

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** Today's total for a page, read straight from the database. */
function views(path: string): number {
  return Number(
    tinker(
      `echo (int) App\\Models\\PageView::where('path', '${path}')->where('day', now('America/Sao_Paulo')->toDateString())->value('views');`,
    ),
  );
}

/** Today's total of one source (referrer, utm or country), read from the database. */
function arrivals(kind: string, value: string): number {
  return Number(
    tinker(
      `echo (int) App\\Models\\TrafficSource::where('kind', '${kind}')->where('value', '${value}')->where('day', now('America/Sao_Paulo')->toDateString())->value('count');`,
    ),
  );
}

/** Counting happens after the response: wait until the total moves (or not). */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
}

test.describe("page views", () => {
  test.skip(!canReachBackend, "needs the local Docker stack");
  test.describe.configure({ mode: "serial" });

  test.describe("a person", () => {
    test.use({ userAgent: CHROME });

    test("opening a page adds one view, with no cookie and nothing from other hosts", async ({ page, context, baseURL }) => {
      const before = views("/pt-br/about");
      const origin = new URL(baseURL!).origin;
      const foreign: string[] = [];
      page.on("request", (r) => {
        if (new URL(r.url()).origin !== origin) foreign.push(r.url());
      });

      await page.goto("/pt-br/about");
      await settle(page);

      expect(views("/pt-br/about")).toBe(before + 1);
      expect(await context.cookies()).toEqual([]);
      expect(foreign).toEqual([]);
    });

    test("a click inside the site counts the page it leads to", async ({ page, site }) => {
      const home = site.home("es");
      await home.goto();
      await settle(page);
      const before = views("/es/articles");

      await home.header.navLink("articles").click();
      await expect(page).toHaveURL(/\/es\/articles$/);
      await settle(page);

      expect(views("/es/articles")).toBe(before + 1);
    });

    test("pages the site prefetches are not counted until opened", async ({ page }) => {
      // The site prefetches article links once they are on screen and the browser
      // is idle, which can be after the network has gone quiet. Which articles it
      // prefetches varies (pages of one route can share a prefetch), so take note of
      // every Spanish article's total and check the one that was prefetched.
      const articles = page.getByRole("main").locator('a[href^="/es/articles/"]');
      const prefetched = page.waitForRequest(
        (r) => r.headers()["next-router-prefetch"] !== undefined && /^\/es\/articles\/[^/]+$/.test(new URL(r.url()).pathname),
        { timeout: 15_000 },
      );

      await page.goto("/es");
      const paths = [...new Set(await articles.evaluateAll((links) => links.map((a) => a.getAttribute("href")!)))];
      const before = Object.fromEntries(paths.map((path) => [path, views(path)]));
      await articles.last().scrollIntoViewIfNeeded();
      const linked = new URL((await prefetched).url()).pathname;
      await settle(page);

      expect(Object.keys(before), "the prefetched page is linked from the home page").toContain(linked);
      expect(views(linked)).toBe(before[linked]);
    });

    test("a missing article is not counted", async ({ page }) => {
      await page.goto(`/en/articles/${MISSING_ARTICLE}`);
      await settle(page);
      expect(views(`/en/articles/${MISSING_ARTICLE}`)).toBe(0);
    });
  });

  test.describe("where visits come from", () => {
    test.use({ userAgent: CHROME, extraHTTPHeaders: { "CF-IPCountry": "PT" } });
    // A site of its own for each run, so its total starts at zero.
    const elsewhere = `e2e-${Date.now()}.example.org`;

    test("an arrival counts its site, campaign and country; clicks inside the site do not", async ({ page, site }) => {
      const campaign = arrivals("utm", "bluesky");
      const country = arrivals("country", "PT");

      await page.goto("/es?utm_source=Bluesky", { referer: `https://www.${elsewhere}/post/1?secret=1` });
      await settle(page);
      expect(arrivals("referrer", elsewhere)).toBe(1);
      expect(arrivals("utm", "bluesky")).toBe(campaign + 1);
      expect(arrivals("country", "PT")).toBe(country + 1);
      expect(arrivals("referrer", `www.${elsewhere}`), "stored without www").toBe(0);

      // A click inside the site: the page is counted, its source is not.
      const before = views("/es/articles");
      await site.home("es").header.navLink("articles").click();
      await expect(page).toHaveURL(/\/es\/articles$/);
      await settle(page);
      expect(views("/es/articles")).toBe(before + 1);
      expect(arrivals("referrer", elsewhere)).toBe(1);
      expect(arrivals("utm", "bluesky")).toBe(campaign + 1);
      expect(arrivals("country", "PT")).toBe(country + 1);

      // Nothing about it is kept in the browser.
      expect(await page.evaluate(() => document.cookie)).toBe("");
      const stored = await page.evaluate(() =>
        JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]),
      );
      for (const trace of [elsewhere, "bluesky", "Bluesky", "utm", "referrer", "PT"]) {
        expect(stored, `browser storage mentions ${trace}`).not.toContain(trace);
      }
    });

    test("a bot arriving from elsewhere is not counted", async ({ request }) => {
      const bot = `bot-${elsewhere}`;
      await request.get("/en/privacy", {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1)", Accept: "text/html", Referer: `https://${bot}/` },
      });
      await new Promise((r) => setTimeout(r, 500));
      expect(arrivals("referrer", bot)).toBe(0);
    });
  });

  test("a bot is not counted", async ({ request }) => {
    const before = views("/en/privacy");
    await request.get("/en/privacy", { headers: { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1)", Accept: "text/html" } });
    await new Promise((r) => setTimeout(r, 500));
    expect(views("/en/privacy")).toBe(before);
  });
});
