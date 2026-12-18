import AxeBuilder from "@axe-core/playwright";
import { API_URL } from "../../playwright.config";
import { ContentApi, SURVEY } from "../../api/ContentApi";
import { expectDocumented } from "../../api/contract";
import { canReachBackend, tinker } from "../../support/backend";
import { expect, test } from "../../support/fixtures";
import { locales, type Locale } from "../../support/locales";
import { testSlug } from "../../support/test-data";

/**
 * The skull button: there only while a survey is on (set in the panel), with a "!"
 * until the reader opens it. The form is on an outside service; the note only links
 * to it. These run alone, last (playwright.config.ts): the button shows on every page.
 */

const url = (locale: Locale) => `https://forms.example.com/e2e-${locale}`;
const title = (locale: Locale) => `Survey ${locale}`;

/** Creates an active survey with a translation in every language; returns its id. */
function createSurvey(): string {
  const name = testSlug("survey");
  return tinker(
    [
      `$s = App\\Models\\Survey::create(['name' => '${name}', 'active' => true]);`,
      `foreach (['en','pt-br','es'] as $l) { $s->translations()->create(['locale' => $l, 'title' => 'Survey ' . $l, 'text' => 'Five questions about ' . $l . '.', 'url' => 'https://forms.example.com/e2e-' . $l]); }`,
      "echo $s->id;",
    ].join(" "),
  );
}

function deleteSurvey(id: string) {
  tinker(`App\\Models\\Survey::find(${id})?->delete();`);
}

test.describe.configure({ mode: "serial" });
test.skip(!canReachBackend, "creates surveys in the local stack");

test("no survey, no button", async ({ site }) => {
  const home = site.home("en");
  await home.goto();
  await expect(home.surveyButton).toHaveCount(0);
  await expect(home.surveyNote).toHaveCount(0);
});

test.describe("with a survey on", () => {
  let id = "";

  test.beforeAll(() => {
    id = createSurvey();
  });

  test.afterAll(() => {
    if (id) deleteSurvey(id);
  });

  test("the API sends it as documented", async ({ playwright }) => {
    const request = await playwright.request.newContext({ baseURL: API_URL });
    const api = new ContentApi(request);
    for (const locale of locales) {
      const body = (await expectDocumented(await api.survey(locale), SURVEY)) as { data: { id: number; url: string } };
      expect(body.data).toMatchObject({ id: Number(id), url: url(locale) });
    }
    await request.dispose();
  });

  for (const locale of locales) {
    test(`the button shows a "!" until its note is opened (${locale})`, async ({ page, site }) => {
      const home = site.home(locale);
      await home.goto();
      const mark = home.surveyButton.getByText("!");

      await expect(mark).toBeVisible();
      await expect(home.surveyNote).toBeHidden();
      await home.surveyButton.click();

      const note = home.surveyNote;
      await expect(note.getByRole("heading", { name: title(locale) })).toBeVisible();
      await expect(note).toContainText(`Five questions about ${locale}.`);
      await expect(note).toContainText(home.text.survey.note);
      const link = note.getByRole("link", { name: home.text.survey.cta });
      await expect(link).toHaveAttribute("href", url(locale));
      // Same tab, and the site has no form of its own.
      await expect(link).not.toHaveAttribute("target", /.+/);
      await expect(page.locator("form, input")).toHaveCount(0);

      await expect(mark).toHaveCount(0);
      await page.reload();
      await expect(home.surveyButton).toBeVisible();
      await expect(mark).toHaveCount(0);
    });
  }

  test("a new survey brings the \"!\" back", async ({ site }) => {
    const home = site.home("en");
    await home.goto();
    await home.surveyButton.click();
    await expect(home.surveyButton.getByText("!")).toHaveCount(0);

    const newer = createSurvey();
    try {
      await home.goto();
      await expect(home.surveyButton.getByText("!")).toBeVisible();
    } finally {
      deleteSurvey(newer);
    }
  });

  test("the note opens and closes with the keyboard, and gives the focus back", async ({ page, site }) => {
    const home = site.home("en");
    await home.goto();
    await home.surveyButton.focus();
    await page.keyboard.press("Enter");
    await expect(home.surveyNote).toBeVisible();

    // The note comes right after its button.
    await page.keyboard.press("Tab");
    await expect(home.surveyNote.getByRole("link", { name: home.text.survey.cta })).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(home.surveyNote).toBeHidden();
    await expect(home.surveyButton).toBeFocused();
  });

  test("the note opens even if the site's scripts never load", async ({ page, site }) => {
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    const home = site.home("en");
    await home.goto();
    await home.surveyButton.click();
    await expect(home.surveyNote.getByRole("link", { name: home.text.survey.cta })).toBeVisible();
  });

  test("the button and the open note pass axe, \"!\" moving or not", async ({ page, site }) => {
    const home = site.home("en");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await home.goto();
    await expect(home.surveyButton.getByText("!")).toBeVisible();
    let results = await new AxeBuilder({ page }).include("[popovertarget=survey-note]").include("#survey-note").analyze();
    expect(results.violations).toEqual([]);

    await home.surveyButton.click();
    results = await new AxeBuilder({ page }).include("#survey-note").analyze();
    expect(results.violations).toEqual([]);
  });

  test("the \"!\" stays still for readers who ask for less motion", async ({ page, site }) => {
    const home = site.home("en");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await home.goto();
    const mark = home.surveyButton.getByText("!");
    await expect(mark).toBeVisible();
    expect(await mark.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  });

  test("turning the survey off takes the button away", async ({ site }) => {
    tinker(`App\\Models\\Survey::find(${id})->update(['active' => false]);`);
    const home = site.home("en");
    await home.goto();
    await expect(home.surveyButton).toHaveCount(0);
  });
});
