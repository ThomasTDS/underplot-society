import { expect, test } from "../../support/fixtures";

/**
 * The typewriter effect on titles: only on a first visit to each page, finished by a
 * key, never for reduced motion, and the whole title is in place for screen readers
 * from the start.
 */

test("the home page types its titles on a first visit, and not on the next", async ({ page, site }) => {
  const home = site.home("en");
  await home.goto();

  // While it types, the heading already has its whole name.
  await expect(home.heading).toHaveAttribute("data-typed", "page");
  await expect(home.heading).toHaveAccessibleName(home.text.articles.latest);
  await expect(page.locator("[data-typing]").first()).toBeAttached();

  await expect(page.locator("html")).not.toHaveClass(/typing/, { timeout: 10_000 });
  await expect(page.locator("[data-typing]")).toHaveCount(0);
  await expect(home.heading).toHaveText(home.text.articles.latest);

  await page.reload();
  await expect(page.locator("html")).not.toHaveClass(/typing/);
  await expect(page.locator("[data-typing]")).toHaveCount(0);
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
