import { institutionalKeys, MISSING_ARTICLE, partialProbe, samples } from "../../support/content";
import { expect, test } from "../../support/fixtures";
import { htmlLang, locales, type Locale } from "../../support/locales";

/**
 * The language rules on every kind of page, from every language to every other:
 * the page's own language, where the language switcher leads, and that a choice
 * made there is remembered. Detection (cookie, Accept-Language) is in
 * locale-detection.spec.ts; hreflang and canonical tags in seo.spec.ts.
 */

type PageKind = {
  name: string;
  /** The page in a language. */
  path: (locale: Locale) => string;
  /** Where the switcher on it leads, for each other language. */
  switchesTo: (target: Locale) => string;
};

const kinds: PageKind[] = [
  { name: "home", path: (l) => `/${l}`, switchesTo: (t) => `/${t}` },
  { name: "article list", path: (l) => `/${l}/articles`, switchesTo: (t) => `/${t}/articles` },
  // Area slugs differ per language, so the filter is left behind.
  { name: "filtered list", path: (l) => `/${l}/articles?area=${samples[l].areaSlug}`, switchesTo: (t) => `/${t}/articles` },
  // Each language has its own slug.
  { name: "article", path: (l) => `/${l}/articles/${samples[l].slug}`, switchesTo: (t) => `/${t}/articles/${samples[t].slug}` },
  ...institutionalKeys.map((key) => ({ name: key, path: (l: Locale) => `/${l}/${key}`, switchesTo: (t: Locale) => `/${t}/${key}` })),
  {
    name: "article not found",
    path: (l) => `/${l}/articles/${MISSING_ARTICLE}`,
    switchesTo: (t) => `/${t}/articles/${MISSING_ARTICLE}`,
  },
];

for (const kind of kinds) {
  test.describe(`${kind.name}: language switcher`, () => {
    for (const locale of locales) {
      test(`from ${locale}`, async ({ site }) => {
        const page = site.any(locale);
        await page.openSettled(kind.path(locale));

        await expect(page.html).toHaveAttribute("lang", htmlLang[locale]);
        const { languages } = page.header;
        await expect(languages.link(locale)).toHaveAttribute("aria-current", "true");
        for (const target of locales) {
          await expect(languages.link(target), target).toHaveAttribute("href", kind.switchesTo(target));
          await expect(languages.link(target)).toHaveAttribute("lang", htmlLang[target]);
        }
        await expect(languages.root.locator("[aria-current]")).toHaveCount(1);
      });
    }
  });
}

test.describe("a choice in the switcher is remembered", () => {
  for (const target of locales) {
    const from = locales.find((l) => l !== target)!;

    test(`choosing ${target} on a ${from} article`, async ({ page, site }) => {
      await site.article(from).goto(samples[from].slug);
      // An article's translations reach the switcher once the page is interactive; a
      // click before that (a slow CI machine) would follow the generic address.
      await expect(site.article(from).header.languages.link(target)).toHaveAttribute(
        "href",
        `/${target}/articles/${samples[target].slug}`,
      );
      await site.article(from).header.languages.choose(target);

      await expect(page).toHaveURL(`/${target}/articles/${samples[target].slug}`);
      await expect(site.article(target).title).toHaveText(samples[target].title);
      await expect(site.any(target).html).toHaveAttribute("lang", htmlLang[target]);

      // Links without a language now open in the chosen one, whatever the browser prefers.
      await page.context().setExtraHTTPHeaders({ "Accept-Language": from });
      await page.goto("/articles");
      await expect(page).toHaveURL(`/${target}/articles`);
    });
  }
});

test.describe("an article missing in a language", () => {
  for (const from of ["en", "pt-br"] as const) {
    test(`from ${from}, the other translation opens and the missing one falls back to the list`, async ({ page, site }) => {
      const other = from === "en" ? "pt-br" : "en";
      const article = site.article(from);
      await article.goto(partialProbe[from]);
      await expect(article.header.languages.link(other)).toHaveAttribute("href", `/${other}/articles/${partialProbe[other]}`);

      await article.header.languages.choose("es");
      await expect(page).toHaveURL("/es/articles?unavailable=article");
      await expect(site.articles("es").notInLanguage).toBeVisible();
      await expect(site.articles("es").html).toHaveAttribute("lang", "es");
    });
  }

  test("is a real 404 under another language's slug", async ({ request }) => {
    for (const locale of locales) {
      const other = locales.find((l) => l !== locale)!;
      const response = await request.get(`/${locale}/articles/${samples[other].slug}`, { maxRedirects: 0 });
      expect(response.status(), `/${locale} with the ${other} slug`).toBe(404);
    }
    expect((await request.get(`/es/articles/${partialProbe.en}`, { maxRedirects: 0 })).status()).toBe(404);
  });
});

test("switching language on a missing article keeps its address", async ({ page, site }) => {
  await site.notFound("en").openSettled(`/en/articles/${MISSING_ARTICLE}`);
  await expect(page).toHaveURL(`/en/articles/${MISSING_ARTICLE}`);

  await site.any("en").header.languages.choose("pt-br");
  await expect(page).toHaveURL(`/pt-br/articles/${MISSING_ARTICLE}`);
  await expect(site.notFound("pt-br").heading).toBeVisible();
});
