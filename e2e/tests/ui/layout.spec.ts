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
    const kind = el instanceof HTMLInputElement ? `radio:${el.value}` : el.tagName.toLowerCase();
    return `${kind}: ${el.textContent?.trim() ?? ""}`.trim();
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
        await expect(home.footer.theme.root).toBeVisible();
        await expectNoHorizontalScroll(page);
      });
    }
  });
}

test.describe("keyboard", () => {
  test("Tab reaches every control in reading order, starting with the skip link", async ({ page, site }) => {
    await site.home("en").goto();

    // Tab through the whole page, until the footer's theme switcher.
    const order: string[] = [];
    while (order.length < 50 && !order.at(-1)?.startsWith("radio:")) {
      await page.keyboard.press("Tab");
      order.push(await focused(page));
    }

    expect(order.slice(0, 8)).toEqual([
      `a: ${en.skipLink}`,
      "a: Underplot Society",
      `a: ${en.nav.home}`,
      `a: ${en.nav.articles}`,
      `a: ${en.nav.about}`,
      ...locales.map((l) => `a: ${localeNames[l]}`),
    ]);
    // Then the page content, and last the theme switcher: the radio group is one
    // Tab stop; arrow keys move inside it (see theme.spec.ts).
    expect(order).toContain(`a: ${en.articles.all}`);
    // The footer's links come right before the theme switcher.
    expect(order.slice(-4, -1)).toEqual([
      `a: ${en.footerNav.privacy}`,
      `a: ${en.footerNav.accessibility}`,
      `a: ${en.newsletter.footer}`,
    ]);
    expect(order.at(-1)).toBe("radio:system:");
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
    await home.header.languages.link("pt-br").focus();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/pt-br$/);
    await expect(home.html).toHaveAttribute("lang", "pt-BR");

    // A link without a language now opens in the chosen one.
    await page.goto("/");
    await expect(page).toHaveURL(/\/pt-br$/);
  });
});
