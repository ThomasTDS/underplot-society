import { BASE_URL } from "../../playwright.config";
import { canReachBackend, tinker } from "../../support/backend";
import { reviewSamples } from "../../support/content";
import { expect, test } from "../../support/fixtures";
import { locales, messages } from "../../support/locales";
import { testSlug } from "../../support/test-data";

/**
 * The reviews section (on in the local stack, REVIEWS_ENABLED). Needs the sample
 * reviews (SampleContentSeeder): one video game review and one card game review in
 * every language, and no tabletop RPG review, so that kind has no filter.
 */

const ORIGIN = new URL(BASE_URL).origin;
const abs = (path: string) => `${ORIGIN}${path}`;
const RELEASE = { en: "03/12/1994", "pt-br": "12/03/1994", es: "12/03/1994" } as const;

for (const locale of locales) {
  const text = messages[locale];
  const labels = text.reviews.labels;
  const samples = reviewSamples[locale];

  test.describe(`reviews (${locale})`, () => {
    test("the menu and the footer lead to the reviews", { tag: "@smoke" }, async ({ page }) => {
      await page.goto(`/${locale}`);
      const footer = page.getByRole("contentinfo");
      await expect(footer.getByRole("link", { name: text.nav.reviews })).toHaveAttribute("href", `/${locale}/reviews`);

      const nav = page.getByRole("navigation", { name: text.nav.label });
      await nav.getByRole("link", { name: text.nav.reviews }).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/reviews$`));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(text.reviews.heading);
      await expect(page.getByText(text.reviews.intro)).toBeVisible();
      await expect(nav.getByRole("link", { name: text.nav.reviews })).toHaveAttribute("aria-current", "page");
    });

    test("filters by kind, each with its count, only for kinds with reviews", async ({ page }) => {
      await page.goto(`/${locale}/reviews`);
      const filters = page.getByRole("navigation", { name: text.reviews.filters }).getByRole("link");
      await expect(filters).toHaveText([
        `${text.reviews.all} 2`,
        `${text.reviews.categories.videogames} 1`,
        `${text.reviews.categories["card-games"]} 1`,
      ]);
      await expect(filters.first()).toHaveAttribute("aria-current", "page");
      const main = page.getByRole("main");
      await expect(main.getByRole("article")).toHaveCount(2);

      await filters.nth(2).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/reviews/card-games$`));
      await expect(filters.nth(2)).toHaveAttribute("aria-current", "page");
      await expect(filters.first()).not.toHaveAttribute("aria-current");
      await expect(main.getByRole("article")).toHaveCount(1);
      await expect(main.getByRole("heading", { name: samples["card-games"][1] })).toBeVisible();

      // The kinds add up: the other one on as well is every listed kind, so every review.
      await filters.nth(1).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/reviews$`));
      await expect(filters.first()).toHaveAttribute("aria-current", "page");
      await expect(main.getByRole("article")).toHaveCount(2);
    });

    test("several kinds at once have one address, kept out of search engines", async ({ page, site }) => {
      // One kind goes to its own page; the same choice in another order to the one address.
      await page.goto(`/${locale}/reviews?category=card-games`);
      await expect(page).toHaveURL(new RegExp(`/${locale}/reviews/card-games$`));
      await page.goto(`/${locale}/reviews?category=tabletop-rpg,videogames`);
      await expect(page).toHaveURL(new RegExp(`/${locale}/reviews\\?category=videogames,tabletop-rpg$`));

      const filters = page.getByRole("navigation", { name: text.reviews.filters }).getByRole("link");
      await expect(filters.nth(1)).toHaveAttribute("aria-current", "true");
      await expect(filters.first()).not.toHaveAttribute("aria-current");
      await expect(page.getByRole("main").getByRole("article")).toHaveCount(1);
      await expect(site.head.meta("robots")).toHaveAttribute("content", /noindex/);

      // Streamed, so the status is already sent: what shows is the not-found page.
      await page.goto(`/${locale}/reviews?category=videogames,movies`);
      await expect(site.notFound(locale).heading).toBeVisible();
      await expect(page.getByRole("main").getByRole("article")).toHaveCount(0);
    });

    test("a kind with nothing out says so, and is kept out of search engines", async ({ page, site }) => {
      await page.goto(`/${locale}/reviews/tabletop-rpg`);
      await expect(page.getByText(text.reviews.empty)).toBeVisible();
      await expect(page.getByRole("main").getByRole("article")).toHaveCount(0);
      await expect(site.head.meta("robots")).toHaveAttribute("content", /noindex/);
    });

    test("a card shows three lines of the fact sheet and the verdict", async ({ page }) => {
      await page.goto(`/${locale}/reviews`);
      const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: samples.videogames[1] }) });
      await expect(card.locator("dt")).toHaveText([labels.game, labels.platform, labels.release]);
      await expect(card.locator("dd")).toHaveText(["Sample Quest", "Mega Drive", RELEASE[locale]]);
      await expect(card.getByText(text.reviews.read)).toBeVisible();
    });

    test("a review shows its full fact sheet without empty entries, and lives under its kind only", async ({ page }) => {
      const [slug, title] = samples["card-games"];
      await page.goto(`/${locale}/reviews/card-games/${slug}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);

      // A year stays a year.
      const sheet = page.getByRole("region", { name: text.reviews.facts });
      await expect(sheet.locator("dt")).toHaveText([labels.game, labels.product, labels.format, labels.release, labels.developer, labels.publishingHouse]);
      await expect(sheet.locator("dd").nth(3)).toHaveText("2022");

      await page.goto(`/${locale}/reviews/videogames/${samples.videogames[0]}`);
      // No developer: no line for it. A full date in the language's order.
      const video = page.getByRole("region", { name: text.reviews.facts });
      await expect(video.locator("dt")).toHaveText([labels.game, labels.platform, labels.genre, labels.release, labels.publisher]);
      await expect(video.locator("dd").nth(3)).toHaveText(RELEASE[locale]);

      const response = await page.goto(`/${locale}/reviews/videogames/${slug}`);
      expect(response?.status()).toBe(404);
    });

    test("the list, the filters and a review have their canonical and translations", async ({ page, site }) => {
      await page.goto(`/${locale}/reviews/card-games`);
      await expect(site.head.canonical).toHaveAttribute("href", abs(`/${locale}/reviews/card-games`));
      expect(await site.head.hreflangs()).toEqual({
        en: abs("/en/reviews/card-games"),
        "pt-BR": abs("/pt-br/reviews/card-games"),
        es: abs("/es/reviews/card-games"),
        "x-default": abs("/reviews/card-games"),
      });
      await expect(site.head.meta("description")).toHaveAttribute("content", text.reviews.description);

      await page.goto(`/${locale}/reviews/videogames/${samples.videogames[0]}`);
      await expect(site.head.canonical).toHaveAttribute("href", abs(`/${locale}/reviews/videogames/${samples.videogames[0]}`));
      expect(await site.head.hreflangs()).toEqual({
        en: abs(`/en/reviews/videogames/${reviewSamples.en.videogames[0]}`),
        "pt-BR": abs(`/pt-br/reviews/videogames/${reviewSamples["pt-br"].videogames[0]}`),
        es: abs(`/es/reviews/videogames/${reviewSamples.es.videogames[0]}`),
        "x-default": abs(`/en/reviews/videogames/${reviewSamples.en.videogames[0]}`),
      });
    });
  });
}

test("the filters are reached and followed with the keyboard", async ({ page }) => {
  const text = messages.en;
  await page.goto("/en/reviews");
  const filters = page.getByRole("navigation", { name: text.reviews.filters }).getByRole("link");
  await filters.first().focus();
  await page.keyboard.press("Tab");
  await expect(filters.nth(1)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(filters.nth(2)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/en\/reviews\/card-games$/);
});

test("the sitemap lists the reviews, and the kinds with something out", async ({ request }) => {
  const xml = await (await request.get("/sitemap/en.xml")).text();
  for (const path of ["/en/reviews", "/en/reviews/videogames", "/en/reviews/card-games", `/en/reviews/card-games/${reviewSamples.en["card-games"][0]}`]) {
    expect(xml).toContain(`<loc>${abs(path)}</loc>`);
  }
  expect(xml).not.toContain(`<loc>${abs("/en/reviews/tabletop-rpg")}</loc>`);
});

test.describe("a scheduled review", () => {
  test.skip(!canReachBackend, "needs the local Docker stack");
  test.describe.configure({ mode: "serial" });

  const slug = testSlug("review-soon");
  const title = `Soon review ${slug}`;
  let id = "";

  test.beforeAll(() => {
    id = tinker(
      [
        "$r = App\\Models\\Review::create(['category' => 'tabletop-rpg', 'game' => 'Soon Game', 'release' => '2025']);",
        `foreach (['en','pt-br','es'] as $l) { $r->translations()->create(['locale' => $l, 'slug' => '${slug}', 'title' => '${title}', 'summary' => 'Teaser ${slug}.', 'verdict' => 'Secret verdict ${slug}.', 'body' => 'Secret body ${slug}.', 'status' => 'published', 'published_at' => now()->addDay()]); }`,
        "echo $r->id;",
      ].join(" "),
    );
  });

  test.afterAll(() => {
    if (id) tinker(`App\\Models\\Review::find(${id})?->delete();`);
  });

  test("opens the list of all reviews, with the time it comes out and nothing to open, never a filtered one", async ({ page }) => {
    const text = messages.en;
    const filters = page.getByRole("navigation", { name: text.reviews.filters }).getByRole("link");
    const first = page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("article") }).first();
    await expect(async () => {
      await page.goto("/en/reviews");
      await expect(first.getByRole("heading", { name: title })).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });

    const card = first.getByRole("article");
    await expect(card.getByRole("link")).toHaveCount(0);
    await expect(card.locator("time")).toHaveCount(1);
    await expect(card.getByText(`${text.upcoming.release}:`)).toBeVisible();
    await expect(card.getByText(`Teaser ${slug}.`)).toBeVisible();
    await expect(card.getByText(/Secret/)).toHaveCount(0);
    await expect(card.locator("dd")).toHaveText(["Soon Game", "2025"]);

    // Not with a filter, not even its own kind's.
    for (const path of ["/en/reviews/tabletop-rpg", "/en/reviews/videogames"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: title }), path).toHaveCount(0);
    }

    // Scheduled is enough for its kind's filter, which counts nothing out yet; from the
    // video games, it turns its kind on as well.
    await expect(filters.nth(3)).toHaveAttribute("href", "/en/reviews?category=videogames,tabletop-rpg");
    await expect(filters.nth(3)).toHaveText(`${text.reviews.categories["tabletop-rpg"]} 0`);

    // Each kind has its drawing; "All" has none.
    for (const [i, icons] of [0, 1, 1, 1].entries()) await expect(filters.nth(i).locator("svg")).toHaveCount(icons);
  });

  test("on the home page, ends where the cards beside it end", async ({ page }) => {
    const section = page.locator('[data-section="reviews"]');
    const soon = section.locator('[data-upcoming="reviews"] article');
    for (const width of [1440, 1000]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(async () => {
        await page.goto("/en");
        await expect(soon.getByRole("heading", { name: title })).toBeVisible({ timeout: 1_000 });
      }).toPass({ timeout: 15_000 });

      const own = await soon.boundingBox();
      const beside = await section.locator("li article").first().boundingBox();
      expect(Math.abs(own!.y + own!.height - (beside!.y + beside!.height)), `${width}px`).toBeLessThan(2);
    }
  });
});
