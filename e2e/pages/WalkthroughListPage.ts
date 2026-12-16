import type { Locator, Page } from "@playwright/test";
import type { Locale } from "../support/locales";
import { SitePage } from "./SitePage";

/** The walkthrough list, /<locale>/walkthroughs. */
export class WalkthroughListPage extends SitePage {
  readonly heading: Locator;
  /** The title of every walkthrough card on the page. */
  readonly titles: Locator;
  /** The notice shown after coming from a walkthrough missing in this language. */
  readonly notInLanguage: Locator;

  constructor(page: Page, locale: Locale) {
    super(page, locale);
    const text = this.text.walkthroughs;
    this.heading = page.getByRole("heading", { level: 1, name: text.heading });
    this.titles = this.main.getByRole("article").getByRole("heading");
    this.notInLanguage = page.getByRole("status").filter({ hasText: text.notInLanguage });
  }

  goto(query = "") {
    return this.open(`/${this.locale}/walkthroughs${query}`);
  }

  /** The card of the walkthrough with this title. */
  card(title: string): Locator {
    return this.main.getByRole("article").filter({ has: this.page.getByRole("heading", { name: title }) });
  }
}
