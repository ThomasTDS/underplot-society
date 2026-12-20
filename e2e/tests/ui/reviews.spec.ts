import { reviewSamples } from "../../support/content";
import { expect, test } from "../../support/fixtures";
import { locales, messages } from "../../support/locales";

/**
 * The reviews section (on in the local stack, REVIEWS_ENABLED): the menu, the page
 * with one band per category, each category's list, and a review with only its
 * category's details. Needs the sample reviews (SampleContentSeeder).
 */

for (const locale of locales) {
  const text = messages[locale];
  const samples = reviewSamples[locale];

  test.describe(`reviews (${locale})`, () => {
    test("the menu leads to one band per category, each to its own list", { tag: "@smoke" }, async ({ page }) => {
      await page.goto(`/${locale}`);
      const nav = page.getByRole("navigation", { name: text.nav.label });
      await nav.getByRole("link", { name: text.nav.reviews }).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/reviews$`));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(text.reviews.heading);

      const main = page.getByRole("main");
      const bands = main.getByRole("listitem").getByRole("link");
      await expect(bands).toHaveCount(3);
      for (const [i, category] of (["games", "cardgame", "rpg"] as const).entries()) {
        await expect(bands.nth(i)).toHaveAttribute("href", `/${locale}/reviews/${category}`);
        await expect(bands.nth(i)).toContainText(text.reviews.categories[category].title);
      }

      await bands.nth(2).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/reviews/rpg$`));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(text.reviews.categories.rpg.title);
      await expect(nav.getByRole("link", { name: text.nav.reviews })).toHaveAttribute("aria-current", "true");
      // Only this category's reviews.
      await expect(main.getByRole("article")).toHaveCount(1);
      await expect(main.getByRole("heading", { name: samples.rpg[1] })).toBeVisible();
    });

    test("a review shows its category's details, and lives under its category only", async ({ page }) => {
      const [slug, title] = samples.cardgame;
      await page.goto(`/${locale}/reviews/cardgame/${slug}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);

      const details = page.getByRole("region", { name: text.reviews.details });
      await expect(details.locator("dt")).toHaveText([text.reviews.cardGame]);
      await expect(details.locator("dd")).toHaveText(["Sample Card Game"]);

      await page.goto(`/${locale}/reviews/games/${slug}`);
      await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(title);
      await expect(page.getByRole("heading", { name: title })).toHaveCount(0);
    });
  });
}
