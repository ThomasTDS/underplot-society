import type { Locator, Page } from "@playwright/test";
import type { Locale } from "../support/locales";
import { SitePage } from "./SitePage";

/** One article, /<locale>/articles/<slug>. */
export class ArticlePage extends SitePage {
  readonly article: Locator;
  readonly title: Locator;
  readonly published: Locator;

  constructor(page: Page, locale: Locale) {
    super(page, locale);
    this.article = this.main.getByRole("article");
    this.title = this.article.getByRole("heading", { level: 1 });
    this.published = this.article.locator("time");
  }

  goto(slug: string) {
    return this.open(`/${this.locale}/articles/${slug}`);
  }
}
