import { samples } from "../../support/content";
import { expect, test } from "../../support/fixtures";

/**
 * The typewriter effect on titles: only on a first visit to each page, finished by a
 * key, never for reduced motion, and the whole title is in place for screen readers
 * from the start.
 */

// The other tests run with reduced motion (playwright.config.ts); these need the effect.
test.use({ reducedMotion: "no-preference" });

test("the home page types its titles on a first visit, and not on the next", async ({ page, site }) => {
  const home = site.home("en");
  await home.goto();

  // While it types, the heading already has its whole name.
  await expect(home.heading).toHaveAttribute("data-typed", "page");
  await expect(home.heading).toHaveAccessibleName(home.text.articles.latest);
  await expect(page.locator("[data-typing]").first()).toBeAttached();

  // The heading types last; by then the name and motto above it are back in view.
  await expect(home.heading).toHaveAttribute("data-typing", { timeout: 10_000 });
  for (const done of await page.locator('[data-typed="home"]').all()) await expect(done).toHaveCSS("opacity", "1");

  await expect(page.locator("html")).not.toHaveClass(/typing/, { timeout: 10_000 });
  await expect(page.locator("[data-typing]")).toHaveCount(0);
  await expect(home.heading).toHaveText(home.text.articles.latest);

  await page.reload();
  await expect(page.locator("html")).not.toHaveClass(/typing/);
  await expect(page.locator("[data-typing]")).toHaveCount(0);
});

test("typing a title moves nothing on the page, even on a slow load", async ({ page, site }) => {
  // Chrome counts a letter that moves as a layout shift even when it is transparent,
  // which once cost an article page 0.12 of CLS on its first visit. On a slow load the
  // page also streams in after the footer: a footer in view would then be pushed down.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 100_000 });
  await page.addInitScript(() => {
    const w = window as unknown as { shift: number };
    w.shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as { value: number }[]) w.shift += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  const article = site.article("en");
  await article.goto(samples.en.slug);
  await expect(article.title).toHaveAttribute("data-typing", { timeout: 15_000 });
  await expect(page.locator("html")).not.toHaveClass(/typing/, { timeout: 15_000 });
  expect(await page.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.01);
});

test("a key finishes it at once", async ({ page, site }) => {
  await site.home("en").goto();
  await expect(page.locator("[data-typing]").first()).toBeAttached();
  await page.keyboard.press("Shift");
  await expect(page.locator("[data-typing]")).toHaveCount(0, { timeout: 1000 });
  await expect(page.locator("html")).not.toHaveClass(/typing/);
});

test("readers who ask for reduced motion never see it", async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await site.home("en").goto();
  await expect(page.locator("html")).not.toHaveClass(/typing/);
  await expect(page.locator("[data-typing]")).toHaveCount(0);
});

test("the titles still show if the site's scripts never load", async ({ page, site }) => {
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  const home = site.home("en");
  await home.goto();
  await expect(home.heading).toBeVisible({ timeout: 8000 });
});
