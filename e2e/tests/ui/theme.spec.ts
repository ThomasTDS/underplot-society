import { expect, test } from "../../support/fixtures";
import { BACKGROUND, type Theme } from "../../support/theme";
import type { Page } from "@playwright/test";

async function expectBackground(page: Page, theme: Theme) {
  await expect(page.locator("body")).toHaveCSS("background-color", BACKGROUND[theme]);
}

test.describe("theme", () => {
  for (const system of ["light", "dark"] as const) {
    test(`automatic follows a ${system} system`, async ({ page, site }) => {
      await page.emulateMedia({ colorScheme: system });
      await page.goto("/en");

      await site.any("en").header.theme.expectChoice("system");
      await expect(page.locator("html")).not.toHaveAttribute("data-theme");
      await expectBackground(page, system);
    });
  }

  for (const [system, chosen] of [
    ["dark", "light"],
    ["light", "dark"],
  ] as const) {
    test(`choosing ${chosen} on a ${system} system wins and is remembered`, { tag: "@smoke" }, async ({ page, site }) => {
      await page.emulateMedia({ colorScheme: system });
      await page.goto("/en");

      await site.any("en").header.theme.choose(chosen);
      await expectBackground(page, chosen);

      await page.reload();
      await site.any("en").header.theme.expectChoice(chosen);
      await expectBackground(page, chosen);

      // Same choice on another page and language.
      await page.goto("/pt-br");
      await expectBackground(page, chosen);
      await page.goto("/no-such-page");
      await expectBackground(page, chosen);
    });
  }

  test("going back to automatic follows the system again, also after reload", async ({ page, site }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/en");

    await site.any("en").header.theme.choose("dark");
    await expectBackground(page, "dark");
    await site.any("en").header.theme.choose("system");
    await expectBackground(page, "light");

    await page.reload();
    await site.any("en").header.theme.expectChoice("system");
    await expectBackground(page, "light");
  });

  test("the switcher works with the keyboard alone", async ({ page, site }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/en");

    const { theme } = site.any("en").header;
    await theme.expectChoice("system");
    await theme.button.focus();
    await page.keyboard.press("Enter");
    await theme.expectChoice("light");
    await expect(theme.button).toBeFocused();
    await expectBackground(page, "light");
  });

  test("a saved theme is set before the page body exists (no flash)", async ({ page, site }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.addInitScript(() => {
      localStorage.setItem("theme", "dark");
      // Record the theme at the moment <body> is inserted, before any of it is painted.
      new MutationObserver((_, observer) => {
        if (!document.body) return;
        observer.disconnect();
        (window as unknown as { themeAtBody: string | null }).themeAtBody =
          document.documentElement.getAttribute("data-theme");
      }).observe(document, { childList: true, subtree: true });
    });

    await page.goto("/en");
    expect(await page.evaluate(() => (window as unknown as { themeAtBody: string | null }).themeAtBody)).toBe("dark");
  });

  test("a saved theme applies even if the app's scripts never load", async ({ page, site }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    await page.route("**/_next/static/**/*.js", (route) => route.abort());

    await page.goto("/en");
    await expectBackground(page, "dark");
  });

  test("the theme button shows the saved choice before the app's scripts run", async ({ page }) => {
    // Changing language reloads the page; the icon once showed "automatic" until the
    // scripts loaded, then jumped to the moon.
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    await page.route("**/_next/static/**/*.js", (route) => route.abort());

    await page.goto("/en");
    const button = page.getByRole("banner").getByRole("button");
    await expect(button.locator('[data-icon="dark"]')).toBeVisible();
    await expect(button.locator('[data-icon="system"]')).toBeHidden();
  });
});
