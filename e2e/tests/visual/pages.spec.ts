import { expect, test } from "../../support/fixtures";
import { mainPages } from "../../support/content";
import type { Page } from "@playwright/test";

// Reference images are made on CI's Linux, where fonts render the same on every run
// (see "Visual regression" in the README). Another system draws text a pixel off.
test.skip(process.platform !== "linux", "reference images are made on Linux; see the README");

const widths = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } } as const;

/** Pages also shot in the dark theme: one of each kind of layout. */
const DARK = new Set(["home (pt-br)", "article (pt-br)", "walkthrough (pt-br)", "review (pt-br)"]);

async function expectLooksTheSame(page: Page, name: string) {
  // A walkthrough's chapters stream in after the page loads: wait for the last one.
  if (name.startsWith("walkthrough (")) await expect(page.getByRole("heading", { name: "A floresta" })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot(`${name}.png`, {
    fullPage: true,
    // Sample content is dated relative to the day it is seeded.
    mask: [page.locator("time")],
  });
}

for (const { name, path } of mainPages().filter((p) => p.name.endsWith("(pt-br)") && !p.name.startsWith("filtered"))) {
  for (const [device, viewport] of Object.entries(widths)) {
    test(`${name}, ${device}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: "light" });
      await page.goto(path);
      await expectLooksTheSame(page, `${name} ${device}`);
    });
  }

  if (DARK.has(name)) {
    test(`${name}, desktop, dark`, async ({ page }) => {
      await page.setViewportSize(widths.desktop);
      await page.emulateMedia({ colorScheme: "dark" });
      await page.goto(path);
      await expectLooksTheSame(page, `${name} desktop dark`);
    });
  }
}
