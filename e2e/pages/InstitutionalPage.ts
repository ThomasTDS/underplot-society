import type { Locator, Page } from "@playwright/test";
import type { InstitutionalKey } from "../support/content";
import type { Locale } from "../support/locales";
import { SitePage } from "./SitePage";

/** About, Privacy or Accessibility. */
export class InstitutionalPage extends SitePage {
  readonly sectionHeadings: Locator;
  readonly draftNote: Locator;

  constructor(
    page: Page,
    locale: Locale,
    readonly key: InstitutionalKey,
  ) {
    super(page, locale);
    this.sectionHeadings = this.main.getByRole("heading", { level: 2 });
    this.draftNote = page.getByRole("note");
  }

  goto() {
    return this.open(`/${this.locale}/${this.key}`);
  }
}
