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

  test("a bot is not counted", async ({ request }) => {
    const before = views("/en/privacy");
    await request.get("/en/privacy", { headers: { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1)", Accept: "text/html" } });
    await new Promise((r) => setTimeout(r, 500));
    expect(views("/en/privacy")).toBe(before);
  });
});
