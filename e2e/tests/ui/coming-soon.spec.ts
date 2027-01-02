import { API_URL } from "../../playwright.config";
import { canReachBackend, tinker } from "../../support/backend";
import { locales } from "../../support/locales";
import { expect, test } from "../../support/fixtures";
import { ribbonWordFits } from "../../support/ribbon";
import { testSlug } from "../../support/test-data";

/**
 * The "coming soon" card on the home page: the next scheduled articles, not links,
 * taking turns when several are due at the same time (alphabetical order). Once out,
 * an article leaves the card for the latest articles. The list of all articles opens
 * with the same card, never a list of one area, and has nothing unreleased otherwise.
 *
 * Needs the local Docker stack (skipped with E2E_SEED=0, like the seeding).
 */
test.describe("coming soon", () => {
  test.skip(!canReachBackend, "needs the local Docker stack");
  test.describe.configure({ mode: "serial" });

  const slug = testSlug("soon");
  // Created in this order, shown in the other: same time, so by title.
  const titles = [`Soon B ${slug}`, `Soon A ${slug}`];
  const ids: string[] = [];

  // An hour from now, to the minute: before anything else a test schedules (a day ahead).
  const at = new Date(Math.floor((Date.now() + 3_600_000) / 60_000) * 60_000).toISOString();

  test.beforeAll(() => {
    titles.forEach((title, i) => {
      ids.push(
        tinker(
          [
            "$a = App\\Models\\Article::create(['area_id' => App\\Models\\Area::orderBy('position')->value('id')]);",
            `foreach (['en','pt-br','es'] as $l) { $a->translations()->create(['locale' => $l, 'slug' => '${slug}-${i}', 'title' => '${title}', 'summary' => 'Teaser ${i}.', 'body' => 'Secret body ${slug}.']); }`,
            `$a->publish(Carbon\\CarbonImmutable::parse('${at}'));`,
            "echo $a->id;",
          ].join(" "),
        ),
      );
    });
  });

  test.afterAll(() => {
    for (const id of ids) tinker(`App\\Models\\Article::find(${id})?->delete();`);
  });

  test("shows the next articles in turns, with nothing to open", async ({ site }) => {
    const home = site.home("en");
    await expect(async () => {
      await home.goto();
      await expect(home.upcoming.getByRole("heading", { name: titles[1] })).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });

    const card = home.upcoming;
    await expect(card.getByRole("link")).toHaveCount(0);
    await expect(card.getByText("Teaser 1.")).toBeVisible();
    await expect(card.locator("time:visible")).toHaveAttribute("datetime", /^\d{4}-/);
    await expect(card.getByText("1 of 2")).toBeVisible();
    await expect(home.latestCards.filter({ hasText: slug })).toHaveCount(0);

    await card.getByRole("button", { name: home.text.upcoming.next }).click();
    await expect(card.getByRole("heading", { name: titles[0] })).toBeVisible();
    await expect(card.getByRole("heading", { name: titles[1] })).toBeHidden();
    await expect(card.getByText("2 of 2")).toBeVisible();
    await card.getByRole("button", { name: home.text.upcoming.next }).click();
    await expect(card.getByText("1 of 2")).toBeVisible();
  });

  for (const locale of locales) {
    test(`the band's word shows whole, at any width (${locale})`, async ({ page, site }) => {
      const home = site.home(locale);
      for (const width of [1440, 1100, 900, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await home.goto();
        await expect(home.upcoming.getByRole("heading", { name: titles[1] })).toBeVisible();
        expect(await ribbonWordFits(home.upcoming), `${width}px`).toBe(true);
      }
    });
  }

  test("the API gives their title and summary, never their slug or their text", async ({ request }) => {
    for (const locale of locales) {
      const body = await (await request.get(`${API_URL}/api/v1/${locale}/upcoming`)).text();
      const mine = (JSON.parse(body).data as Record<string, unknown>[]).filter((item) => titles.includes(String(item.title)));
      expect(mine.map((item) => item.title), locale).toEqual([titles[1], titles[0]]);
      for (const item of mine) expect(Object.keys(item).sort(), locale).toEqual(["area", "cover", "locale", "number", "published_at", "summary", "title"]);
      expect(body, locale).not.toContain(`${slug}-`);
      expect(body, locale).not.toContain("Secret body");
    }
  });

  test("the list of all articles opens with the card; a list of one area has none", async ({ site }) => {
    const list = site.articles("en");
    const first = list.main.getByRole("listitem").filter({ has: list.page.getByRole("article") }).first();
    await expect(async () => {
      await list.goto();
      await expect(first.locator("[data-upcoming]").getByRole("heading", { name: titles[1] })).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await expect(first.getByRole("link")).toHaveCount(0);
    // Its title shows on the card, but nothing links to it.
    await expect(list.main.locator(`a[href*="${slug}"]`)).toHaveCount(0);

    await list.filter.getByRole("link").nth(1).click();
    await expect(list.page).toHaveURL(/\?area=/);
    await expect(list.main.locator("[data-upcoming]")).toHaveCount(0);
    await expect(list.page.getByText(titles[1])).toHaveCount(0);
  });

  test("with the card, every page of the list shows 12 cards: 11 articles and the card, then 12", async ({ site, request }) => {
    // Old articles, so the newest ones (and the home page) stay as they are.
    const older = tinker(
      [
        "$ids = [];",
        "foreach (range(1, 12) as $n) {",
        "$a = App\\Models\\Article::create(['area_id' => App\\Models\\Area::orderBy('position')->value('id')]);",
        `foreach (['en','pt-br','es'] as $l) { $a->translations()->create(['locale' => $l, 'slug' => '${slug}-old-'.$n, 'title' => 'Old '.$n.' ${slug}', 'summary' => 'Old.', 'body' => 'Old.']); }`,
        "$a->publish(now()->subYears(3)->addDays($n)); $ids[] = $a->id; }",
        "echo implode(',', $ids);",
      ].join(" "),
    );
    try {
      const meta = (await (await request.get(`${API_URL}/api/v1/en/articles?per_page=1`)).json()).meta as { total: number };
      const list = site.articles("en");
      const items = list.main.getByRole("listitem").filter({ has: list.page.getByRole("article") });

      await list.goto();
      await expect(list.main.locator("[data-upcoming]")).toHaveCount(1);
      await expect(items).toHaveCount(12);

      // The 12th newest opens the second page, after the 11 of the first.
      await list.goto("?page=2");
      await expect(list.main.locator("[data-upcoming]")).toHaveCount(0);
      await expect(items).toHaveCount(Math.min(12, meta.total - 11));
    } finally {
      tinker(`App\\Models\\Article::whereIn('id', [${older}])->get()->each->delete();`);
    }
  });

  test("once out, an article leaves the card for the latest articles", async ({ site }) => {
    tinker(`App\\Models\\Article::find(${ids[1]})->publish(now()->subMinute());`);

    const home = site.home("en");
    await expect(async () => {
      await home.goto();
      await expect(home.latestCards.filter({ hasText: titles[1] })).toHaveCount(1, { timeout: 1_000 });
      await expect(home.upcoming.getByRole("heading", { name: titles[0] })).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await expect(home.upcoming.getByRole("heading", { name: titles[1] })).toHaveCount(0);
    await expect(home.upcoming.getByRole("button")).toHaveCount(0);

    tinker(`App\\Models\\Article::find(${ids[0]})->publish(now()->subMinute());`);
    await expect(async () => {
      await home.goto();
      await expect(home.latestCards.filter({ hasText: titles[0] })).toHaveCount(1, { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await expect(home.upcoming.getByText(slug)).toHaveCount(0);
  });
});
