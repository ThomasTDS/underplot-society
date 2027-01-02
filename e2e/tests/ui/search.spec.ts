import type { Page } from "@playwright/test";
import { samples, walkthroughSamples } from "../../support/content";
import { expect, test } from "../../support/fixtures";
import { locales, messages } from "../../support/locales";

/**
 * The search above each list: a plain form (?q=), kept as the filters and pages change,
 * and a link that clears the search and the filters at once. Needs the sample content.
 */

async function search(page: Page, label: string, words: string) {
  await page.getByRole("searchbox", { name: label }).fill(words);
  await page.getByRole("searchbox", { name: label }).press("Enter");
}

for (const locale of locales) {
  const sample = samples[locale];
  const text = messages[locale].search;

  test(`the articles can be searched, with the area filter, and cleared (${locale})`, async ({ site, page }) => {
    const list = site.articles(locale);
    await list.goto();
    await expect(page.getByRole("link", { name: text.clear })).toHaveCount(0);

    // Words of the title, in another case: "Stories beneath" → "STORIES BENEATH".
    const words = sample.areaTitle.split(": ")[1].split(" ").slice(0, 2).join(" ").toUpperCase();
    await search(page, text.label, words);
    await expect(page).toHaveURL(new RegExp(`/${locale}/articles\\?q=`));
    await expect(list.titles).toHaveText([sample.areaTitle]);
    await expect(page.getByRole("searchbox", { name: text.label })).toHaveValue(words);

    // A filter keeps the words searched for.
    await expect(list.area(sample.area)).toHaveAttribute("href", new RegExp(`area=${sample.areaSlug}&q=`));

    await page.getByRole("link", { name: text.clear }).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/articles$`));
    await expect(page.getByRole("searchbox", { name: text.label })).toHaveValue("");
    await expect(list.titles.filter({ hasText: sample.title })).toBeVisible();
  });
}

test("a search that finds nothing says so, on every list", async ({ page }) => {
  const text = messages.en.search;
  for (const list of ["articles", "walkthroughs", "reviews"]) {
    await page.goto(`/en/${list}?q=zqxwv`);
    await expect(page.getByRole("status").filter({ hasText: text.noResults.replace("{q}", "zqxwv") })).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
    await expect(page.getByRole("link", { name: text.clear })).toHaveAttribute("href", `/en/${list}`);
  }
});

test("the walkthroughs can be searched", async ({ site, page }) => {
  const list = site.walkthroughs("en");
  await list.goto();
  await search(page, messages.en.search.label, "first walkthrough");
  await expect(list.titles.filter({ hasText: walkthroughSamples.en.title })).toBeVisible();
});

test("a review kind keeps the words searched for", async ({ page }) => {
  await page.goto("/en/reviews/card-games");
  await search(page, messages.en.search.label, "sample");
  await expect(page).toHaveURL(/\/en\/reviews\/card-games\?q=sample$/);
  const filter = page.getByRole("navigation", { name: messages.en.reviews.filters });
  await expect(filter.getByRole("link").first()).toHaveAttribute("href", "/en/reviews?q=sample");
});
