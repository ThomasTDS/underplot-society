import type { Locator, Page } from "@playwright/test";
import { canReachBackend, tinker } from "../../support/backend";
import { walkthroughSamples } from "../../support/content";
import { expect, test } from "../../support/fixtures";
import { ribbonWordFits } from "../../support/ribbon";
import { locales, messages } from "../../support/locales";
import { testSlug } from "../../support/test-data";

/**
 * The walkthroughs section: menu, list, cards, the walkthrough page with the game's
 * details and its contents, and the home page's section. Needs the sample walkthrough
 * (SampleContentSeeder), which global-setup.ts seeds in the local stack.
 */

const en = messages.en;
const RED = "rgb(255, 95, 79)";

/**
 * Scrolls to the bottom until the back-to-top button shows. On a slow machine the
 * chapters may still be arriving when the page opens: the first scroll then stops
 * short of a screen down, and the page grows with no scroll to show the button.
 * A reader scrolling down meets the button once it is a screen down.
 */
async function scrollToBottom(page: Page, button: Locator) {
  await expect(async () => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(button).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}

for (const locale of locales) {
  const sample = walkthroughSamples[locale];
  const text = messages[locale];

  test.describe(`walkthroughs (${locale})`, () => {
    test(
      "the menu has them between articles and reviews, and lists them as cards",
      { tag: "@smoke" },
      async ({ site }) => {
        const home = site.home(locale);
        await home.goto();
        await expect(home.header.nav.getByRole("link")).toHaveText([
          text.nav.home,
          text.nav.articles,
          text.nav.walkthroughs,
          text.nav.reviews,
          text.nav.about,
        ]);

        await home.header.navLink("walkthroughs").click();
        const list = site.walkthroughs(locale);
        await expect(list.page).toHaveURL(
          new RegExp(`/${locale}/walkthroughs$`),
        );
        await expect(list.heading).toBeVisible();
        await expect(home.header.navLink("walkthroughs")).toHaveAttribute(
          "aria-current",
          "page",
        );

        const card = list.card(sample.title);
        await expect(card).toContainText("001");
        // Number, platform (short, full name on hover) and genres, one to a cell.
        const strip = card.locator("p").first().locator(":scope > span");
        await expect(strip).toHaveText([/001$/, /PS1$/, /RPG$/, /\w+$/]);
        await expect(card.getByTitle("PlayStation")).toHaveText("PS1");

        await card.getByRole("link", { name: sample.title }).click();
        await expect(list.page).toHaveURL(
          new RegExp(`/${locale}/walkthroughs/${sample.slug}$`),
        );
      },
    );

    test("a walkthrough shows only the game's filled details, and its contents", async ({
      site,
    }) => {
      const page = site.walkthrough(locale);
      await page.goto(sample.slug);
      await expect(page.title).toHaveText(sample.title);

      const w = text.walkthroughs;
      await expect(page.detail(w.platform)).toHaveText("PlayStation");
      await expect(page.detail(w.developer)).toHaveText("Sample Studio");
      await expect(page.detail(w.releaseYear)).toHaveText("1998");
      await expect(page.detail(w.franchise)).toHaveText("Sample Saga");
      // Left empty in the panel, so not shown at all.
      await expect(
        page.game.getByText(w.publisher, { exact: true }),
      ).toHaveCount(0);
      await expect(
        page.game.getByText(w.alternativeNames, { exact: true }),
      ).toHaveCount(0);

      // Two chapters, the first with two parts.
      await expect(page.contents.getByRole("link")).toHaveCount(4);
      await expect(page.contentsBar).toBeHidden();
    });

    test("a missing walkthrough is a real 404", async ({ request }) => {
      expect(
        (
          await request.get(`/${locale}/walkthroughs/e2e-no-such-walkthrough`, {
            maxRedirects: 0,
          })
        ).status(),
      ).toBe(404);
    });
  });
}

test("a contents link goes to its section", async ({ site }) => {
  const page = site.walkthrough("en");
  await page.goto(walkthroughSamples.en.slug);
  await expect(page.contents.getByRole("link")).toHaveText([
    "Getting started",
    "The first town",
    "Shops",
    "The forest",
  ]);

  await page.contents.getByRole("link", { name: "Shops" }).click();
  await expect(page.page).toHaveURL(/#shops$/);
  await expect(
    page.article.getByRole("heading", { name: "Shops", level: 3 }),
  ).toBeInViewport();
});

test("the home page shows the latest walkthroughs below the articles, with a red stamp", async ({
  site,
}) => {
  const home = site.home("en");
  await home.goto();
  await expect(home.walkthroughs).toBeVisible();
  const articles = (await home.latest.boundingBox())!;
  const walkthroughs = (await home.walkthroughs.boundingBox())!;
  expect(walkthroughs.y).toBeGreaterThan(articles.y + articles.height);

  const card = home.walkthroughCards.filter({
    hasText: walkthroughSamples.en.title,
  });
  await expect(card).toBeVisible();
  const stamp = home.walkthroughCards
    .first()
    .getByText(en.walkthroughs.new, { exact: true });
  await expect(stamp).toBeVisible();
  await expect(stamp).toHaveCSS("background-color", RED);
  // Whole, as an article's: its left end, past the card's edge, is not cut off.
  await stamp.scrollIntoViewIfNeeded();
  const box = (await stamp.boundingBox())!;
  const atLeftEnd = await stamp.evaluate(
    (el, { x, y }) => el.contains(document.elementFromPoint(x, y)),
    { x: box.x + 6, y: box.y + box.height / 2 },
  );
  expect(atLeftEnd, "the stamp's left end shows").toBe(true);

  await home.walkthroughs
    .getByRole("link", { name: en.walkthroughs.all })
    .click();
  await expect(home.page).toHaveURL(/\/en\/walkthroughs$/);
});

// One block, run in order: walkthroughs created at the same moment by two workers
// could be given the same number.
test.describe("walkthroughs a test creates", () => {
  test.skip(!canReachBackend, "needs the local Docker stack");
  test.describe.configure({ mode: "serial" });

  test.describe("a walkthrough with many chapters", () => {
    const slug = testSlug("long-guide");
    const CHAPTERS = 60;
    let id = "";

    test.beforeAll(() => {
      // Published a month ago, so it is never the newest walkthrough of another test.
      id = tinker(
        [
          "$body = collect(range(1, " +
            CHAPTERS +
            '))->map(fn ($n) => "## Chapter $n\\n\\n" . str_repeat("Text of chapter $n. ", 40) . "\\n\\n### Part $n\\n\\nMore text.")->implode("\\n\\n");',
          "$w = App\\Models\\Walkthrough::create(['platform' => 'Test console']);",
          `foreach (['en','pt-br','es'] as $l) { $w->translations()->create(['locale' => $l, 'slug' => '${slug}-' . $l, 'title' => 'Long ${slug}', 'summary' => 'Synopsis.', 'genres' => ['RPG'], 'body' => $body]); }`,
          "$w->publish(now()->subDays(30));",
          "echo $w->id;",
        ].join(" "),
      );
    });

    test.afterAll(() => {
      tinker(`App\\Models\\Walkthrough::find(${id})?->delete();`);
    });

    test("lists every chapter, scrolls on its own and marks the chapter being read", async ({
      site,
    }) => {
      const page = site.walkthrough("en");
      await page.goto(`${slug}-en`);
      const links = page.contents.getByRole("link");
      await expect(links).toHaveCount(CHAPTERS * 2);

      const box = page.contents.locator("div");
      expect(
        await box.evaluate((el) => el.scrollHeight > el.clientHeight),
      ).toBe(true);

      await page.page
        .locator("#chapter-45")
        .evaluate((el) => el.scrollIntoView());
      const current = page.contents.getByRole("link", {
        name: "Chapter 45",
        exact: true,
      });
      await expect(current).toHaveAttribute("aria-current", "location");
      await expect(page.contents.locator("[aria-current]")).toHaveCount(1);
      // Kept in view inside the column, which scrolled by itself.
      await expect(current).toBeInViewport();
      expect(await box.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    });

    test("a button goes back to the top in one quick scroll, once a screen down", async ({ page, site }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      const guide = site.walkthrough("en");
      await guide.goto(`${slug}-en`);
      const button = page.getByRole("button", { name: en.backToTop });
      await expect(button).toBeHidden();

      await scrollToBottom(page, button);
      const box = (await button.boundingBox())!;
      expect(box.x).toBeLessThan(40); // bottom left

      const started = Date.now();
      await button.click();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      expect(Date.now() - started).toBeLessThan(2_000);
      await expect(button).toBeHidden();

      // The keyboard starts again from the top: the skip link comes first.
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: en.skipLink })).toBeFocused();
    });

    test("with less motion, the button jumps straight to the top", async ({ page, site }) => {
      const guide = site.walkthrough("en");
      await guide.goto(`${slug}-en`);
      const button = page.getByRole("button", { name: en.backToTop });
      await scrollToBottom(page, button);
      await button.click();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });

    test("on a phone the contents are a bar that opens, and closes after a choice", async ({
      site,
    }) => {
      await site
        .walkthrough("en")
        .page.setViewportSize({ width: 390, height: 844 });
      const page = site.walkthrough("en");
      await page.goto(`${slug}-en`);
      await expect(page.contents).toBeHidden();
      await expect(page.contentsBar).toBeVisible();

      const bar = page.contentsBar;
      const link = bar.getByRole("link", { name: "Chapter 30", exact: true });
      await expect(link).toBeHidden();
      await bar.locator("summary").click();
      await link.click();

      await expect(page.page).toHaveURL(/#chapter-30$/);
      await expect(link).toBeHidden();
      const heading = page.article.getByRole("heading", {
        name: "Chapter 30",
        exact: true,
      });
      await expect(heading).toBeInViewport();
      // Not hidden under the bar, which stays at the top.
      const barBox = (await bar.boundingBox())!;
      const headingBox = (await heading.boundingBox())!;
      expect(headingBox.y).toBeGreaterThanOrEqual(barBox.y + barBox.height);
    });
  });

  test.describe("walkthroughs coming soon", () => {
    const slug = testSlug("soon-guide");
    const title = `Soon guide ${slug}`;
    let id = "";

    test.beforeAll(() => {
      id = tinker(
        [
          "$w = App\\Models\\Walkthrough::create(['platform' => 'Test console']);",
          `foreach (['en','pt-br','es'] as $l) { $w->translations()->create(['locale' => $l, 'slug' => '${slug}-' . $l, 'title' => '${title}', 'summary' => 'Teaser.', 'genres' => ['RPG'], 'body' => 'Secret ${slug}.']); }`,
          "$w->publish(now()->addDay());",
          "echo $w->id;",
        ].join(" "),
      );
    });

    test.afterAll(() => {
      tinker(`App\\Models\\Walkthrough::find(${id})?->delete();`);
    });

    test("shows the next walkthrough on the home page, with a red band and nothing to open", async ({
      site,
    }) => {
      const home = site.home("en");
      await expect(async () => {
        await home.goto();
        await expect(
          home.upcomingWalkthroughs.getByRole("heading", { name: title }),
        ).toBeVisible({ timeout: 1_000 });
      }).toPass({ timeout: 15_000 });

      const card = home.upcomingWalkthroughs;
      await expect(card.getByRole("link")).toHaveCount(0);
      await expect(card).toContainText("Test console");
      await expect(
        card.locator("[data-ribbon-word]").locator(".."),
      ).toHaveCSS("background-color", RED);
      await expect(home.walkthroughCards.filter({ hasText: slug })).toHaveCount(
        0,
      );
      // The articles' own card is a different one.
      await expect(home.upcoming.getByText(title)).toHaveCount(0);
    });

    test("opens the list of all walkthroughs", async ({ page }) => {
      const first = page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("article") }).first();
      await expect(async () => {
        await page.goto("/en/walkthroughs");
        await expect(first.locator('[data-upcoming="walkthroughs"]').getByRole("heading", { name: title })).toBeVisible({ timeout: 1_000 });
      }).toPass({ timeout: 15_000 });
      await expect(first.getByRole("link")).toHaveCount(0);
    });

    for (const locale of locales) {
      test(`the band's word shows whole, at any width (${locale})`, async ({ page, site }) => {
        const home = site.home(locale);
        for (const width of [1440, 1100, 900, 390]) {
          await page.setViewportSize({ width, height: 900 });
          await home.goto();
          const card = home.upcomingWalkthroughs;
          await expect(card.getByRole("heading", { name: title })).toBeVisible();
          expect(await ribbonWordFits(card), `${width}px`).toBe(true);
        }
      });
    }
  });

  test.describe("a walkthrough on another platform", () => {
    const slug = testSlug("platform-guide");
    const title = `Platform guide ${slug}`;
    const platform = `Console ${slug}`;
    let id = "";

    test.beforeAll(() => {
      id = tinker(
        [
          `$w = App\\Models\\Walkthrough::create(['platform' => '${platform}']);`,
          `foreach (['en','pt-br','es'] as $l) { $w->translations()->create(['locale' => $l, 'slug' => '${slug}-' . $l, 'title' => '${title}', 'summary' => 'Synopsis.', 'genres' => ['RPG'], 'body' => 'Text.']); }`,
          "$w->publish(now()->subDays(40));",
          "echo $w->id;",
        ].join(" "),
      );
    });

    test.afterAll(() => {
      tinker(`App\\Models\\Walkthrough::find(${id})?->delete();`);
    });

    test("the list filters by platform: each with its count, and they add up", async ({ site }) => {
      const list = site.walkthroughs("en");
      const filter = list.page.getByRole("navigation", { name: en.walkthroughs.filterLabel });
      const own = filter.getByRole("link", { name: new RegExp(`^${platform} 1$`) });
      await expect(async () => {
        await list.goto();
        await expect(own).toBeVisible({ timeout: 1_000 });
      }).toPass({ timeout: 15_000 });
      await expect(filter.getByRole("link", { name: en.walkthroughs.allPlatforms })).toHaveAttribute("aria-current", "page");

      await own.click();
      const ownSlug = platform.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      await expect(list.page).toHaveURL(`/en/walkthroughs?platform=${ownSlug}`);
      await expect(own).toHaveAttribute("aria-current", "page");
      await expect(list.main.getByRole("article").getByRole("heading")).toHaveText([title]);
      // Clicked again, it turns off.
      await expect(own).toHaveAttribute("href", "/en/walkthroughs");
    });
  });
});
