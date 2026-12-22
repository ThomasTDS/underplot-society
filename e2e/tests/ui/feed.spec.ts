import { samples } from "../../support/content";
import { expect, test } from "../../support/fixtures";
import { BASE_URL } from "../../playwright.config";
import { htmlLang, locales, messages } from "../../support/locales";

const ORIGIN = new URL(BASE_URL).origin;

for (const locale of locales) {
  test(`the RSS feed lists what is out in ${locale}, and every page points to it`, async ({ page, request }) => {
    const response = await request.get(`/${locale}/feed.xml`);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("application/rss+xml; charset=utf-8");

    const xml = await response.text();
    expect(xml).toContain(`<language>${htmlLang[locale]}</language>`);
    expect(xml).toContain(`<atom:link href="${ORIGIN}/${locale}/feed.xml" rel="self" type="application/rss+xml"/>`);
    expect(xml).toContain(`<link>${ORIGIN}/${locale}/articles/${samples[locale].slug}</link>`);
    expect(xml).toContain(`<category>${messages[locale].nav.articles}</category>`);
    // Only this language.
    for (const other of locales.filter((l) => l !== locale)) expect(xml).not.toContain(`${ORIGIN}/${other}/articles/`);

    await page.goto(`/${locale}/articles`);
    await expect(page.locator('link[rel="alternate"][type="application/rss+xml"]')).toHaveAttribute(
      "href",
      `${ORIGIN}/${locale}/feed.xml`,
    );
  });
}

test("a feed in a language the site does not have is a 404", async ({ request }) => {
  expect((await request.get("/fr/feed.xml")).status()).toBe(404);
});
