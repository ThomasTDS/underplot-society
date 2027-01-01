import { API_URL } from "../../playwright.config";
import { MISSING_ARTICLE, samples, XSS_PROBE } from "../../support/content";
import { expect, test } from "../../support/fixtures";
import { locales } from "../../support/locales";

/**
 * Needs the sample content (SampleContentSeeder and XssProbeSeeder), which
 * global-setup.ts seeds in the local stack.
 */

for (const locale of locales) {
  const sample = samples[locale];

  test.describe(`articles (${locale})`, () => {
    test("the list shows published articles and filters by area", { tag: "@smoke" }, async ({ site }) => {
      const list = site.articles(locale);
      await list.goto();
      await expect(list.heading).toBeVisible();
      await expect(list.titles.filter({ hasText: sample.title })).toBeVisible();
      await expect(list.allAreas).toHaveAttribute("aria-current", "page");

      await list.area(sample.area).click();
      await expect(list.page).toHaveURL(new RegExp(`/${locale}/articles\\?area=`));
      await expect(list.area(sample.area)).toHaveAttribute("aria-current", "page");
      await expect(list.titles).toHaveText([sample.areaTitle]);
      // Each area shows how many of its articles are out; clicked again, it turns off.
      await expect(list.area(sample.area)).toHaveText(new RegExp(`^${sample.area}\\s+\\d+$`));
      await expect(list.area(sample.area)).toHaveAttribute("href", `/${locale}/articles`);
    });

    test("cards show the article's number, and only the article shows its fact sheet", async ({ site }) => {
      const list = site.articles(locale);
      await list.goto();
      const card = list.card(sample.title);
      // "Nº 003" is read as words: the number label, then three digits.
      await expect(card.getByText(new RegExp(`^${list.text.articles.number}\\s*\\S+\\s*\\d{3}$`))).toBeVisible();
      await expect(card.getByRole("term")).toHaveCount(0);

      const article = site.article(locale);
      await article.goto(sample.slug);
      // The sheet beside the text ends with the article's area.
      await expect(article.factSheet.getByRole("term").first()).toHaveText(sample.fact.label);
      await expect(article.factSheet.getByRole("definition").first()).toHaveText(sample.fact.value);
      await expect(article.factSheet.getByRole("term").last()).toHaveText(list.text.articles.area);
    });

    test("an article opens with its formatted body, and the switcher follows its translations", { tag: "@smoke" }, async ({ site }) => {
      await site.articles(locale).goto();
      await site.articles(locale).articleLink(sample.title).click();

      const article = site.article(locale);
      await expect(article.page).toHaveURL(`/${locale}/articles/${sample.slug}`);
      await expect(article.title).toHaveText(sample.title);
      // A heading of the body, not the fact sheet's.
      await expect(article.article.getByRole("heading", { level: 2 }).filter({ hasNotText: article.text.articles.facts }).first()).toBeVisible();
      await expect(article.article.locator("blockquote")).toBeVisible();
      await expect(article.published).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}T/);

      const other = locales.find((l) => l !== locale)!;
      await expect(article.header.languages.link(other)).toHaveAttribute("href", `/${other}/articles/${samples[other].slug}`);
    });

    test("an unknown article shows the not-found message in the page's language", async ({ site }) => {
      await site.article(locale).goto(MISSING_ARTICLE);
      const notFound = site.notFound(locale);
      await expect(notFound.heading).toBeVisible();
      await expect(notFound.homeLink).toHaveAttribute("href", `/${locale}`);
      await expect(site.head.metaContaining("robots", "noindex")).toBeAttached();
      await expect(site.article(locale).article).toHaveCount(0);
    });
  });
}

test("navigating inside the site to an unknown article shows the message in place, without reloading", async ({ page, site }) => {
  await site.home("en").goto();
  await page.waitForLoadState("networkidle");
  const documents: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "document") documents.push(r.url());
  });

  // A client-side navigation, as a link inside the site makes.
  await page.evaluate((path) => (window as unknown as { next: { router: { push(href: string): void } } }).next.router.push(path), `/en/articles/${MISSING_ARTICLE}`);

  await expect(page).toHaveURL(new RegExp(`/en/articles/${MISSING_ARTICLE}$`));
  await expect(site.notFound("en").heading).toBeVisible();
  expect(documents, "no full page load").toEqual([]);
});

test("the home page shows the latest articles, in a row that scrolls past three", async ({ page, site, request }) => {
  const home = site.home("en");
  await home.goto();
  const total: number = (await (await request.get(`${API_URL}/api/v1/en/articles?per_page=1`)).json()).meta.total;
  expect(total, "the sample data has more than one row of articles").toBeGreaterThan(3);
  await expect(home.latestCards).toHaveCount(Math.min(total, 9));
  await expect(home.allArticles).toHaveAttribute("href", "/en/articles");

  const previous = home.latest.getByRole("button", { name: home.text.articles.carouselPrevious });
  const next = home.latest.getByRole("button", { name: home.text.articles.carouselNext });
  const track = home.latest.locator("ul").locator("..");
  const scrolled = () => track.evaluate((el) => el.scrollLeft);

  await expect(previous).toHaveAttribute("aria-disabled", "true");
  await expect(next).toHaveAttribute("aria-disabled", "false");
  await next.click();
  await expect.poll(scrolled).toBeGreaterThan(0);
  await expect(previous).toHaveAttribute("aria-disabled", "false");
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await expect(next, "the focus stays on the arrow at the end").toBeFocused();
  // Back to the start, one screenful at a time, by keyboard: Playwright will not click
  // an arrow once it is disabled, and it can turn disabled between a check and a click.
  await previous.focus();
  await expect
    .poll(async () => {
      await page.keyboard.press("Enter");
      return scrolled();
    })
    .toBe(0);
  await expect(previous).toHaveAttribute("aria-disabled", "true");
});

test.describe("hostile article content", () => {
  for (const locale of locales) {
    test(`runs no script and shows the attempts as text (${locale})`, async ({ page, site }) => {
      const dialogs: string[] = [];
      page.on("dialog", (dialog) => {
        dialogs.push(dialog.message());
        void dialog.dismiss();
      });

      const { article, title } = site.article(locale);
      await site.article(locale).goto(XSS_PROBE);
      await expect(article).toContainText("Text after the attacks.");
      // The title's script tag is shown as text, not run.
      await expect(title).toContainText("<script>");

      // Give event handlers (onerror, onload, ontoggle) a chance to fire.
      await page.waitForLoadState("load");
      await page.waitForTimeout(500);

      // Click every link in the body: none may run a javascript: URL.
      for (const link of await article.locator("a").all()) {
        await link.click({ modifiers: ["ControlOrMeta"] }).catch(() => {});
      }

      expect(await page.evaluate(() => (window as unknown as { __xss?: unknown }).__xss)).toBeUndefined();
      expect(dialogs).toEqual([]);
      await expect(article.locator("script, iframe, svg, details, [onerror], [onload], [ontoggle]")).toHaveCount(0);
      await expect(article.locator('a[href^="javascript" i], img[src^="javascript" i]')).toHaveCount(0);
    });
  }
});

