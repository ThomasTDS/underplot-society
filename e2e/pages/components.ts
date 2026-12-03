import type { Locator, Page } from "@playwright/test";
import { localeNames, messages, type Locale } from "../support/locales";
import type { Theme } from "../support/theme";

/** The language switcher in the header: one link per language. */
export class LanguageSwitcher {
  readonly root: Locator;

  constructor(page: Page, locale: Locale) {
    this.root = page.getByRole("banner").getByRole("navigation", { name: messages[locale].language.label });
  }

  link(target: Locale): Locator {
    return this.root.getByRole("link", { name: localeNames[target] });
  }
}

/** The theme switcher in the footer: a group of three radios. */
export class ThemeSwitcher {
  readonly root: Locator;

  constructor(
    page: Page,
    private readonly locale: Locale,
  ) {
    this.root = page.getByRole("contentinfo").getByRole("group", { name: messages[locale].theme.legend });
  }

  radio(choice: Theme | "system"): Locator {
    return this.root.getByRole("radio", { name: messages[this.locale].theme[choice] });
  }

  async choose(choice: Theme | "system") {
    await this.radio(choice).check();
  }
}

/** The header: the site's name, the main navigation and the language switcher. */
export class SiteHeader {
  readonly root: Locator;
  readonly siteLink: Locator;
  readonly nav: Locator;
  readonly languages: LanguageSwitcher;

  constructor(
    page: Page,
    private readonly locale: Locale,
  ) {
    this.root = page.getByRole("banner");
    this.siteLink = this.root.getByRole("link", { name: "Underplot Society" });
    this.nav = this.root.getByRole("navigation", { name: messages[locale].nav.label });
    this.languages = new LanguageSwitcher(page, locale);
  }

  navLink(item: "home" | "articles" | "about"): Locator {
    return this.nav.getByRole("link", { name: messages[this.locale].nav[item] });
  }
}

/** The footer: site information links, the newsletter link and the theme switcher. */
export class SiteFooter {
  readonly root: Locator;
  readonly nav: Locator;
  readonly newsletter: Locator;
  readonly theme: ThemeSwitcher;

  constructor(
    page: Page,
    private readonly locale: Locale,
  ) {
    const text = messages[locale];
    this.root = page.getByRole("contentinfo");
    this.nav = this.root.getByRole("navigation", { name: text.footerNav.label });
    this.newsletter = this.root.getByRole("link", { name: text.newsletter.footer });
    this.theme = new ThemeSwitcher(page, locale);
  }

  navLink(item: "privacy" | "accessibility"): Locator {
    return this.nav.getByRole("link", { name: messages[this.locale].footerNav[item] });
  }
}
