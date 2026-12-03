import { test as base } from "@playwright/test";
import { ArticleListPage } from "../pages/ArticleListPage";
import { ArticlePage } from "../pages/ArticlePage";
import { Head } from "../pages/Head";
import { HomePage } from "../pages/HomePage";
import { InstitutionalPage } from "../pages/InstitutionalPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { SitePage } from "../pages/SitePage";
import type { InstitutionalKey } from "./content";
import type { Locale } from "./locales";

/** The site's pages for the test's browser page, in any language. */
export type Site = {
  any(locale: Locale): SitePage;
  home(locale: Locale): HomePage;
  articles(locale: Locale): ArticleListPage;
  article(locale: Locale): ArticlePage;
  institutional(locale: Locale, key: InstitutionalKey): InstitutionalPage;
  notFound(locale: Locale): NotFoundPage;
  head: Head;
};

/** Playwright's test, with `site` giving each spec its page objects. */
export const test = base.extend<{ site: Site }>({
  site: async ({ page }, use) => {
    await use({
      any: (locale) => new SitePage(page, locale),
      home: (locale) => new HomePage(page, locale),
      articles: (locale) => new ArticleListPage(page, locale),
      article: (locale) => new ArticlePage(page, locale),
      institutional: (locale, key) => new InstitutionalPage(page, locale, key),
      notFound: (locale) => new NotFoundPage(page, locale),
      head: new Head(page),
    });
  },
});

export { expect } from "@playwright/test";
