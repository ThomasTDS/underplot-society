import type { Locator, Page } from "@playwright/test";
import type { Locale } from "../support/locales";
import { SitePage } from "./SitePage";

/** One walkthrough, /<locale>/walkthroughs/<slug>. */
export class WalkthroughPage extends SitePage {
  readonly article: Locator;
  readonly title: Locator;
  /** The game's details at the top. */
  readonly game: Locator;
  /** The contents beside the text (wide screens). */
  readonly contents: Locator;
  /** The contents bar that opens the list (narrow screens). */
  readonly contentsBar: Locator;

  constructor(page: Page, locale: Locale) {
    super(page, locale);
    const text = this.text.walkthroughs;
    this.article = this.main.getByRole("article");
    this.title = this.article.getByRole("heading", { level: 1 });
    this.game = this.article.getByRole("region", { name: text.game });
    this.contents = this.article.getByRole("navigation", { name: text.contents });
    this.contentsBar = this.article.locator("details").filter({ has: page.locator("summary", { hasText: text.contents }) });
  }

  goto(slug: string) {
    return this.open(`/${this.locale}/walkthroughs/${slug}`);
  }

  /** The value shown for a detail of the game ("Platform" → "PlayStation"). */
  detail(label: string): Locator {
    return this.game.locator("div").filter({ has: this.page.locator("dt", { hasText: new RegExp(`^${label}$`) }) }).locator("dd");
  }
}
