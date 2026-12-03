import type { Locator, Page, Response } from "@playwright/test";
import { messages, type Locale } from "../support/locales";
import { SiteFooter, SiteHeader } from "./components";

/** What every page of the site shares: header, main content, footer and skip link. */
export class SitePage {
  readonly header: SiteHeader;
  readonly footer: SiteFooter;
  readonly main: Locator;
  readonly h1: Locator;
  readonly skipLink: Locator;
  readonly html: Locator;

  constructor(
    readonly page: Page,
    readonly locale: Locale,
  ) {
    this.header = new SiteHeader(page, locale);
    this.footer = new SiteFooter(page, locale);
    this.main = page.getByRole("main");
    this.h1 = page.getByRole("heading", { level: 1 });
    this.skipLink = page.getByRole("link", { name: messages[locale].skipLink });
    this.html = page.locator("html");
  }

  /** The texts of this page's language. */
  get text() {
    return messages[this.locale];
  }

  async open(path: string): Promise<Response | null> {
    return this.page.goto(path);
  }

  /** Opens the page and waits for its streamed parts (articles, status) to arrive. */
  async openSettled(path: string): Promise<Response | null> {
    const response = await this.page.goto(path);
    await this.page.waitForLoadState("networkidle");
    return response;
  }
}
