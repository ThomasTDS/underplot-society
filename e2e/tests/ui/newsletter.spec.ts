import { expect, test } from "../../support/fixtures";
import { locales } from "../../support/locales";

/**
 * Item 10.1: the newsletter is a link to Substack (the local stack sets a placeholder
 * address). The site has no form and never handles an email address.
 */

const SUBSTACK = "https://underplot-example.substack.com/";

for (const locale of locales) {
  test(`the skull button and the footer link to the newsletter on Substack (${locale})`, async ({ page, site }) => {
    const home = site.home(locale);
    await home.goto();

    await expect(home.newsletter).toBeHidden();
    await home.newsletterButton.click();
    await expect(home.newsletter).toContainText(home.text.newsletter.text);
    await expect(home.subscribe).toHaveAttribute("href", SUBSTACK);
    await expect(home.footer.newsletter).toHaveAttribute("href", SUBSTACK);

    // Same tab, no form, nowhere to type an email address.
    await expect(home.subscribe).not.toHaveAttribute("target", /.+/);
    await expect(page.locator("form, input[type=email]")).toHaveCount(0);
  });
}

test("the note opens and closes with the keyboard, and gives the focus back", async ({ page, site }) => {
  const home = site.home("en");
  await home.goto();
  await home.newsletterButton.focus();
  await page.keyboard.press("Enter");
  await expect(home.newsletter).toBeVisible();

  // The note comes right after its button.
  await page.keyboard.press("Tab");
  await expect(home.subscribe).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(home.newsletter).toBeHidden();
  await expect(home.newsletterButton).toBeFocused();
});

test("the note opens even if the site's scripts never load", async ({ page, site }) => {
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  const home = site.home("en");
  await home.goto();
  await home.newsletterButton.click();
  await expect(home.subscribe).toBeVisible();
});

test("the footer link works with the keyboard", async ({ site }) => {
  const home = site.home("en");
  await home.goto();
  await home.footer.newsletter.focus();
  await expect(home.footer.newsletter).toBeFocused();
});
