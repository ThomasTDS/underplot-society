import { BASE_URL } from "../../playwright.config";
import { institutional, institutionalKeys } from "../../support/content";
import { expect, test } from "../../support/fixtures";
import { htmlLang, locales } from "../../support/locales";

/**
 * Item 10.2: About, Privacy and Accessibility in every language, reachable from the
 * header and footer, and the same page in each language.
 */

const SITE = new URL(BASE_URL).origin;

for (const locale of locales) {
  const content = institutional[locale];

  test(`the header and footer lead to each page (${locale})`, { tag: "@smoke" }, async ({ page, site }) => {
    const current = site.any(locale);
    await site.home(locale).goto();

    await current.header.navLink("about").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/about$`));
    await expect(current.h1).toHaveText(content.about.title);
    await expect(current.header.navLink("about")).toHaveAttribute("aria-current", "page");

    await current.footer.navLink("privacy").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/privacy$`));
    await expect(current.h1).toHaveText(content.privacy.title);

    await current.footer.navLink("accessibility").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/accessibility$`));
    await expect(current.h1).toHaveText(content.accessibility.title);
  });

  for (const key of institutionalKeys) {
    test(`the ${key} page has its title, description, sections and draft notice (${locale})`, async ({ page, site }) => {
      const data = content[key];
      const institutionalPage = site.institutional(locale, key);
      await institutionalPage.goto();

      await expect(page).toHaveTitle(`${data.title} · Underplot Society`);
      await expect(site.head.meta("description")).toHaveAttribute("content", data.description);
      await expect(institutionalPage.html).toHaveAttribute("lang", htmlLang[locale]);
      await expect(institutionalPage.sectionHeadings).toHaveText(data.sections.map((s) => s.heading));
      if (data.draft) await expect(institutionalPage.draftNote).toHaveText(institutionalPage.text.pages.draft);
    });
  }
}

test("the language switcher keeps the reader on the same page", async ({ page, site }) => {
  const privacy = site.institutional("pt-br", "privacy");
  await privacy.goto();
  await privacy.header.languages.link("en").click();
  await expect(page).toHaveURL(/\/en\/privacy$/);
  await expect(privacy.h1).toHaveText(institutional.en.privacy.title);
});

test("each page is canonical and lists its translations", async ({ site }) => {
  await site.institutional("es", "accessibility").goto();
  await expect(site.head.canonical).toHaveAttribute("href", `${SITE}/es/accessibility`);
  expect(await site.head.hreflangs()).toEqual({
    ...Object.fromEntries(locales.map((l) => [htmlLang[l], `${SITE}/${l}/accessibility`])),
    "x-default": `${SITE}/accessibility`,
  });
});

test("the stand-alone 404 page looks like the rest of the site", async ({ page, site }) => {
  const look = async () => ({
    background: await page.locator("body").evaluate((el) => getComputedStyle(el).backgroundColor),
    headingFont: await page.locator("h1").evaluate((el) => getComputedStyle(el).fontFamily),
    textFont: await page.locator("body").evaluate((el) => getComputedStyle(el).fontFamily),
  });
  await site.home("en").goto();
  const ours = await look();

  await page.goto("/no-such-page");
  await expect(page.getByText("Underplot Society", { exact: true })).toBeVisible();
  await expect(site.any("en").h1).toHaveText("404");
  expect(await look()).toEqual(ours);
});
