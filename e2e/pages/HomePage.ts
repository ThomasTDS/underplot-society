import type { Locator, Page } from "@playwright/test";
import type { Locale } from "../support/locales";
import { SitePage } from "./SitePage";

export type ApiStatus = "operational" | "degraded" | "unreachable";

/** The localized home page: /en, /pt-br or /es. */
export class HomePage extends SitePage {
  readonly heading: Locator;
  readonly statusRegion: Locator;
  readonly apiStatus: Locator;
  readonly latest: Locator;
  /** The latest articles' cards, without the "coming soon" card beside them. */
  readonly latestCards: Locator;
  /** The "coming soon" card: the next scheduled articles, not links. */
  readonly upcoming: Locator;
  readonly allArticles: Locator;
  /** The latest walkthroughs, below the articles, and their own "coming soon" card. */
  readonly walkthroughs: Locator;
  readonly walkthroughCards: Locator;
  readonly upcomingWalkthroughs: Locator;
  /** The skull button, there only while a survey is on, and the note it opens. */
  readonly surveyButton: Locator;
  readonly surveyNote: Locator;

  constructor(page: Page, locale: Locale) {
    super(page, locale);
    const text = this.text;
    this.heading = page.getByRole("heading", { level: 1, name: text.articles.latest });
    this.statusRegion = page.getByRole("region", { name: text.status.heading });
    // The marker element carries the machine-readable status; the text is for people.
    this.apiStatus = this.statusRegion.locator("[data-status]");
    this.latest = page.getByRole("region", { name: text.articles.latest });
    this.latestCards = this.latest.getByRole("list").getByRole("article");
    this.upcoming = page.getByRole("region", { name: text.upcoming.label, exact: true });
    this.walkthroughs = page.getByRole("region", { name: text.walkthroughs.latest });
    this.walkthroughCards = this.walkthroughs.getByRole("list").getByRole("article");
    this.upcomingWalkthroughs = page.getByRole("region", { name: text.walkthroughs.comingSoon });
    this.allArticles = this.latest.getByRole("link", { name: text.articles.all });
    this.surveyButton = page.getByRole("button", { name: text.survey.label });
    this.surveyNote = page.locator("#survey-note");
  }

  goto() {
    return this.open(`/${this.locale}`);
  }

  /** The visible label for a given status, in this page's language. */
  statusLabel(status: ApiStatus) {
    return this.text.status[status];
  }
}
