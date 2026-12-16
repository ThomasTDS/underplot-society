import AxeBuilder from "@axe-core/playwright";
import { mainPages } from "../../support/content";
import { expect, test } from "../../support/fixtures";

/**
 * Item 9.2: axe on every main page, in every language, in both themes, at phone and
 * desktop widths. A serious or critical violation fails the test (and CI); minor
 * and moderate ones are attached to the report and listed as annotations, to fix
 * without blocking a merge.
 *
 * Unlike the unit tests, this runs in a real browser, so axe also checks the colour
 * contrast of the final, rendered page.
 */

const pages = [...mainPages({ fallback: true }), { name: "page not found (all languages)", path: "/no-such-page" }];

const views = [
  { name: "desktop", viewport: { width: 1280, height: 800 } },
  { name: "phone", viewport: { width: 360, height: 740 } },
] as const;

const BLOCKING = new Set(["serious", "critical"]);

for (const theme of ["dark", "light"] as const) {
  for (const view of views) {
    test.describe(`axe, ${theme} theme, ${view.name}`, () => {
      test.use({ colorScheme: theme, viewport: view.viewport });

      for (const { name, path } of pages) {
        test(name, async ({ page }, testInfo) => {
          await page.goto(path);
          await page.waitForLoadState("networkidle");
          // A first visit types the titles (typewriter.spec.ts); the letters still to
          // come are transparent until then, so axe checks the page once it is done.
          await expect(page.locator("html")).not.toHaveClass(/typing/, { timeout: 10_000 });
          await expect(page.locator("[data-typing]")).toHaveCount(0);

          // axe cannot measure text over an image: the cards' and header's textures and the
          // illustrated background are hidden, so it measures the plain colours;
          // tokens.test.ts checks the text over the texture and over every pixel of
          // the background.
          await page.addStyleTag({
            content: "article::before, section[data-kind]::before, header::before { display: none !important; } :root { --backdrop: none !important; }",
          });

          const results = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
            .analyze();

          await testInfo.attach("axe-results.json", {
            body: JSON.stringify(results.violations, null, 2),
            contentType: "application/json",
          });

          const describe = (v: (typeof results.violations)[number]) =>
            `${v.impact}: ${v.id} (${v.help}) at ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`;

          for (const v of results.violations.filter((v) => !BLOCKING.has(v.impact ?? ""))) {
            testInfo.annotations.push({ type: "axe (non-blocking)", description: describe(v) });
          }

          const blocking = results.violations.filter((v) => BLOCKING.has(v.impact ?? "")).map(describe);
          expect(blocking, "serious or critical accessibility violations").toEqual([]);

          // Contrast that axe could not work out (for example over an image) would pass
          // unchecked; it must be checked, so it counts as a failure.
          const uncheckedContrast = results.incomplete
            .filter((v) => v.id === "color-contrast" || v.id === "color-contrast-enhanced")
            .flatMap((v) => v.nodes.map((n) => n.target.join(" ")));
          expect(uncheckedContrast, "text whose contrast axe could not check").toEqual([]);
          expect(results.passes.some((v) => v.id === "color-contrast"), "axe checked the contrast of the text").toBe(true);
        });
      }
    });
  }
}
