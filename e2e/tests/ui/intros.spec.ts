import { expect, test } from "../../support/fixtures";
import { locales, messages } from "../../support/locales";

/** Each section's own page says what it is, under its title; the home page does not. */
for (const locale of locales) {
  test(`the articles, walkthroughs and reviews pages open with their intro, the home page without (${locale})`, async ({ page }) => {
    const text = messages[locale];
    const sections = [
      { path: "articles", intro: text.articles.intro },
      { path: "walkthroughs", intro: text.walkthroughs.intro },
      { path: "reviews", intro: text.reviews.intro },
    ];

    for (const { path, intro } of sections) {
      await page.goto(`/${locale}/${path}`);
      const paragraph = page.locator("h1 + p");
      await expect(paragraph, path).toHaveText(intro);
    }

    await page.goto(`/${locale}`);
    for (const { intro } of sections) await expect(page.getByText(intro)).toHaveCount(0);
  });
}
