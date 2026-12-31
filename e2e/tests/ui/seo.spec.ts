import { MISSING_ARTICLE, partialProbe, samples } from "../../support/content";
import { expect, test } from "../../support/fixtures";
import { BASE_URL } from "../../playwright.config";
import aiCrawlers from "../../../frontend/src/seo/ai-crawlers.json";
import { htmlLang, locales, messages } from "../../support/locales";

/**
 * SEO tags as the local stack serves them. Browsers get the metadata streamed into
 * the body; crawlers (by user agent) get it in <head> before anything else, which
 * the last test checks. Locally the site runs as production does
 * (SITE_INDEXING=on); staging's "never index" mode is covered by unit tests.
 */

const ORIGIN = new URL(BASE_URL).origin;
const abs = (path: string) => `${ORIGIN}${path}`;
const OG_LOCALE = { en: "en_US", "pt-br": "pt_BR", es: "es_ES" } as const;

const articleSlugs = { en: samples.en.slug, "pt-br": samples["pt-br"].slug, es: samples.es.slug } as const;

for (const locale of locales) {
  test.describe(`SEO (${locale})`, () => {
    test("the home page has its title, canonical, hreflang and share tags", async ({ page, site }) => {
      await page.goto(`/${locale}`);

      await expect(page).toHaveTitle(`Underplot Society: ${messages[locale].home.tagline}`);
      await expect(site.head.canonical).toHaveAttribute("href", abs(`/${locale}`));
      expect(await site.head.hreflangs()).toEqual({
        en: abs("/en"),
        "pt-BR": abs("/pt-br"),
        es: abs("/es"),
        "x-default": ORIGIN,
      });
      await expect(site.head.meta("robots")).toHaveAttribute("content", "index, follow");
      await expect(site.head.meta("og:locale")).toHaveAttribute("content", OG_LOCALE[locale]);
      await expect(site.head.meta("og:image")).toHaveAttribute("content", abs("/share-card.png"));
      await expect(page.locator("html")).toHaveAttribute("lang", htmlLang[locale]);
    });

    test("the article list is canonical without filters, and a filtered list is its own page", async ({ page, site }) => {
      await page.goto(`/${locale}/articles`);
      await expect(page).toHaveTitle(`${messages[locale].articles.heading} · Underplot Society`);
      await expect(site.head.canonical).toHaveAttribute("href", abs(`/${locale}/articles`));
      expect(Object.keys(await site.head.hreflangs())).toEqual(["en", "pt-BR", "es", "x-default"]);

      await page.goto(`/${locale}/articles?unavailable=article`);
      await expect(site.head.canonical).toHaveAttribute("href", abs(`/${locale}/articles`));
    });

    test("an article points to itself and to its own slug in each language", async ({ page, site }) => {
      await page.goto(`/${locale}/articles/${articleSlugs[locale]}`);

      await expect(site.head.canonical).toHaveAttribute("href", abs(`/${locale}/articles/${articleSlugs[locale]}`));
      expect(await site.head.hreflangs()).toEqual({
        en: abs(`/en/articles/${articleSlugs.en}`),
        "pt-BR": abs(`/pt-br/articles/${articleSlugs["pt-br"]}`),
        es: abs(`/es/articles/${articleSlugs.es}`),
        "x-default": abs(`/en/articles/${articleSlugs.en}`),
      });
      await expect(site.head.meta("og:type")).toHaveAttribute("content", "article");
      await expect(site.head.meta("article:published_time")).toHaveAttribute("content", /^\d{4}-\d{2}-\d{2}T/);
      await expect(site.head.meta("description")).toHaveAttribute("content", /.+/);
    });

    test("the home page and an article say what they are, for search engines (schema.org)", async ({ request }) => {
      const data = async (path: string) => {
        const html = await (await request.get(path)).text();
        return [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
      };

      expect(await data(`/${locale}`)).toEqual([expect.objectContaining({ "@type": "WebSite", url: abs(`/${locale}`), inLanguage: htmlLang[locale] })]);

      const path = `/${locale}/articles/${articleSlugs[locale]}`;
      expect(await data(path)).toEqual([
        expect.objectContaining({
          "@type": "Article",
          url: abs(path),
          inLanguage: htmlLang[locale],
          headline: expect.any(String),
          datePublished: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
          publisher: expect.objectContaining({ name: "Underplot Society" }),
        }),
      ]);
    });

    test("the sitemap lists the language's pages and articles", async ({ request }) => {
      const response = await request.get(`/sitemap/${locale}.xml`);
      expect(response.status()).toBe(200);
      const xml = await response.text();

      for (const path of [
        `/${locale}`,
        `/${locale}/articles`,
        `/${locale}/articles/${articleSlugs[locale]}`,
        `/${locale}/about`,
        `/${locale}/privacy`,
        `/${locale}/accessibility`,
      ]) {
        expect(xml).toContain(`<loc>${abs(path)}</loc>`);
      }
      // Only this language's pages are listed (others only as alternates).
      const other = locales.find((l) => l !== locale)!;
      expect(xml).not.toContain(`<loc>${abs(`/${other}/articles/${articleSlugs[other]}`)}</loc>`);
    });
  });
}

test("an unknown article is kept out of search engines", async ({ page, site }) => {
  await page.goto(`/en/articles/${MISSING_ARTICLE}`);
  await expect(site.head.meta("robots")).toHaveAttribute("content", /noindex/);
});

test("a partly translated article lists only the languages it is published in", async ({ page, site }) => {
  await page.goto(`/en/articles/${partialProbe.en}`);
  expect(await site.head.hreflangs()).toEqual({
    en: abs(`/en/articles/${partialProbe.en}`),
    "pt-BR": abs(`/pt-br/articles/${partialProbe["pt-br"]}`),
    "x-default": abs(`/en/articles/${partialProbe.en}`),
  });
});

test("the share image and the loading art are served", async ({ request }) => {
  for (const [path, type] of [["/share-card.png", "image/png"], ["/thinking-white.webp", "image/webp"], ["/thinking-black.webp", "image/webp"]]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(response.headers()["content-type"], path).toBe(type);
  }
});

test("robots.txt allows crawling and lists one sitemap per language", async ({ request }) => {
  const text = await (await request.get("/robots.txt")).text();
  expect(text).toContain("Allow: /");
  for (const locale of locales) {
    expect(text).toContain(`Sitemap: ${abs(`/sitemap/${locale}.xml`)}`);
  }
});

test("robots.txt asks AI training crawlers and agents to stay away, and lets search crawlers in", async ({ request }) => {
  const text = await (await request.get("/robots.txt")).text();
  // Groups are separated by a blank line; find the one each crawler belongs to.
  const groups = text.split(/\n\s*\n/);
  const groupOf = (agent: string) => groups.find((g) => new RegExp(`^User-Agent: ${agent}$`, "im").test(g)) ?? "";

  for (const agent of [...aiCrawlers.training, ...aiCrawlers.agents, ...aiCrawlers.robotsOnly]) {
    expect(groupOf(agent), agent).toMatch(/^Disallow: \/$/m);
  }
  for (const agent of aiCrawlers.allowed) expect(groupOf(agent), agent).toBe("");
  expect(groupOf("\\*")).toMatch(/^Allow: \/$/m);
});

test("pages carry no robots header in production mode", async ({ request }) => {
  const response = await request.get("/en");
  expect(response.headers()["x-robots-tag"]).toBeUndefined();
});

for (const [crawler, userAgent] of [
  ["Googlebot", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"],
  ["Bingbot", "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)"],
  ["a link preview", "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)"],
]) {
  test(`${crawler} gets the metadata in <head>, before the page body`, async ({ request }) => {
    for (const path of ["/pt-br", `/pt-br/articles/${articleSlugs["pt-br"]}`]) {
      const html = await (await request.get(path, { headers: { "User-Agent": userAgent } })).text();
      const head = html.slice(0, html.indexOf("</head>"));
      expect(head, path).toContain(`<link rel="canonical" href="${abs(path)}"/>`);
      expect(head, path).toContain('hrefLang="x-default"');
      expect(head, path).toContain('<meta name="robots" content="index, follow"/>');
      expect(head, path).toContain('<meta property="og:image"');
    }
  });
}
