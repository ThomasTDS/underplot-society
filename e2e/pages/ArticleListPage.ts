import type { Locator, Page } from "@playwright/test";
import type { Locale } from "../support/locales";
import { SitePage } from "./SitePage";

/** The article list, /<locale>/articles, with its area filter. */
export class ArticleListPage extends SitePage {
  readonly heading: Locator;
  readonly filter: Locator;
  readonly allAreas: Locator;
  /** The title of every article card on the page. */
  readonly titles: Locator;
  /** The notice shown after coming from an article missing in this language. */
  readonly notInLanguage: Locator;

  constructor(page: Page, locale: Locale) {
    super(page, locale);
    const text = this.text.articles;
    this.heading = page.getByRole("heading", { level: 1, name: text.heading });
    this.filter = page.getByRole("navigation", { name: text.filterLabel });
    this.allAreas = this.filter.getByRole("link", { name: text.allAreas });
    this.titles = this.main.getByRole("article").getByRole("heading");
    this.notInLanguage = page.getByRole("status").filter({ hasText: text.notInLanguage });
  }

  goto(query = "") {
    return this.open(`/${this.locale}/articles${query}`);
  }

  area(name: string): Locator {
    return this.filter.getByRole("link", { name });
  }

  /** The card of the article with this title. */
  card(title: string): Locator {
    return this.main.getByRole("article").filter({ has: this.page.getByRole("heading", { name: title }) });
  }

  articleLink(title: string): Locator {
    return this.page.getByRole("link", { name: title });
  }
}
