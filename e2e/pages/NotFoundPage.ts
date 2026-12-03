import type { Locator, Page } from "@playwright/test";
import type { Locale } from "../support/locales";
import { SitePage } from "./SitePage";

/** The translated not-found message, shown for a missing article. */
export class NotFoundPage extends SitePage {
  readonly heading: Locator;
  readonly homeLink: Locator;

  constructor(page: Page, locale: Locale) {
    super(page, locale);
    this.heading = page.getByRole("heading", { level: 1, name: this.text.notFound.title });
    this.homeLink = page.getByRole("link", { name: this.text.notFound.home });
  }
}
