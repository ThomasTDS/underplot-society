import type { Page } from "@playwright/test";
import { expect, test } from "../../support/fixtures";
import { localeNames, locales, messages } from "../../support/locales";

const en = messages.en;

const viewports = {
  phone: { width: 360, height: 740 },
  desktop: { width: 1280, height: 800 },
} as const;

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "the page should not scroll sideways").toBeLessThanOrEqual(0);
}

/** Describes the focused element as "role: name", for comparing Tab order. */
async function focused(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return "body";
    // Text hidden from screen readers is left out, as in the element's name: while the
    // site's name types, its typed letters are a second, aria-hidden copy.
    const spoken = el.cloneNode(true) as HTMLElement;
    spoken.querySelectorAll("[aria-hidden]").forEach((n) => n.remove());
    return `${el.tagName.toLowerCase()}: ${el.getAttribute("aria-label") ?? spoken.textContent?.trim() ?? ""}`;
  });
}

for (const [device, viewport] of Object.entries(viewports)) {
  test.describe(`base layout on ${device}`, () => {
    test.use({ viewport });

    for (const locale of locales) {
      test(`shows header, content and footer in ${locale}, without sideways scroll`, async ({ page, site }) => {
        const home = site.home(locale);
        await home.goto();

        await expect(home.header.siteLink).toBeVisible();
        await expect(home.header.nav).toBeVisible();
        await expect(home.header.languages.root).toBeVisible();
        await expect(home.main).toBeVisible();
        await expect(home.header.theme.button).toBeVisible();
        await expect(home.footer.nav).toBeVisible();
        await expect(home.footer.instagram).toHaveAttribute("href", "https://www.instagram.com/underplotsociety/");
        await expect(home.footer.root.getByRole("link", { name: "YouTube" })).toHaveAttribute("href", "https://www.youtube.com/@UnderplotSociety");
        await expectNoHorizontalScroll(page);
      });
    }
  });
}

test("under the cursor, a link's underline turns the brand's gold, in the footer and the cards", async ({ site }) => {
  const gold = "rgb(217, 164, 65)";
  const home = site.home("en");
  await home.goto();
  const decoration = (el: Element) => getComputedStyle(el).textDecorationColor;

  await home.footer.instagram.hover();
  await expect.poll(() => home.footer.instagram.evaluate(decoration)).toBe(gold);

  const card = home.latestCards.first();
  await card.hover();
  await expect.poll(() => card.getByRole("heading").getByRole("link").evaluate(decoration)).toBe(gold);
});

test.describe("keyboard", () => {
  test("Tab reaches every control in reading order, starting with the skip link", async ({ page, site }) => {
    await site.home("en").goto();
    // The menu streams in whole after a first version without Reviews (known only once
    // the server has checked there is one): tabbing before it would walk the old one.
    await expect(page.getByRole("banner").getByRole("link", { name: en.nav.reviews, exact: true })).toBeVisible();

    // Tab through the whole page, until the footer's last link (with no survey on,
    // there is no skull button after it).
    const last = `a: ${en.newsletter.footer}`;
    const order: string[] = [];
    while (order.length < 80 && order.at(-1) !== last) {
      await page.keyboard.press("Tab");
      order.push(await focused(page));
    }

    expect(order.slice(0, 9)).toEqual([
      `a: ${en.skipLink}`,
      "a: Underplot Society",
      `summary: EN ${localeNames.en}`,
      `button: ${en.theme.legend}: ${en.theme.system}`,
      `a: ${en.nav.home}`,
      `a: ${en.nav.articles}`,
      `a: ${en.nav.walkthroughs}`,
      `a: ${en.nav.reviews}`,
      `a: ${en.nav.about}`,
    ]);
    // Then the page content, and last the footer's links.
    expect(order).toContain(`a: ${en.articles.all}`);
    expect(order).toContain(`a: ${en.walkthroughs.all}`);
    expect(order).toContain(`a: ${en.reviews.allLink}`);
    expect(order.slice(-9)).toEqual([
      `a: ${en.nav.articles}`,
      `a: ${en.nav.walkthroughs}`,
      `a: ${en.nav.reviews}`,
      `a: ${en.nav.about}`,
      `a: ${en.footerNav.privacy}`,
      `a: ${en.footerNav.accessibility}`,
      "a: Instagram",
      "a: YouTube",
      `a: ${en.newsletter.footer}`,
    ]);
    expect(order.at(-1)).toBe(last);
    expect(order).not.toContain("body");
  });

  test("the skip link appears on focus and moves focus to the content", async ({ page, site }) => {
    const home = site.home("en");
    await home.goto();
    const skip = home.skipLink;

    await expect(skip).not.toBeInViewport();
    await page.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();

    await page.keyboard.press("Enter");
    await expect(home.main).toBeFocused();
  });

  test("the language switcher works from the keyboard and is remembered", { tag: "@smoke" }, async ({ page, site }) => {
    const home = site.home("en");
    await home.goto();
    await home.header.languages.button.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(home.header.languages.link("pt-br")).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/pt-br$/);
    await expect(home.html).toHaveAttribute("lang", "pt-BR");

    // A link without a language now opens in the chosen one.
    await page.goto("/");
    await expect(page).toHaveURL(/\/pt-br$/);
  });
});
