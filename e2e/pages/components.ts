import { expect, type Locator, type Page } from "@playwright/test";
import { localeNames, messages, type Locale } from "../support/locales";
import type { Theme } from "../support/theme";

/** The language switcher in the header: a menu with one link per language. */
export class LanguageSwitcher {
  readonly root: Locator;
  readonly button: Locator;

  constructor(page: Page, locale: Locale) {
    this.root = page.getByRole("banner").getByRole("navigation", { name: messages[locale].language.label });
    this.button = this.root.locator("summary");
  }

  /** The link is in the page even while the menu is closed. */
  link(target: Locale): Locator {
    return this.root.getByRole("link", { name: localeNames[target], includeHidden: true });
  }

  async choose(target: Locale) {
    await this.button.click();
    await this.link(target).click();
  }
}

/** The theme switcher in the header: one button that goes through the three choices. */
export class ThemeSwitcher {
  readonly button: Locator;

  constructor(
    page: Page,
    private readonly locale: Locale,
  ) {
    this.button = page.getByRole("banner").getByRole("button", { name: `${messages[locale].theme.legend}: ` });
  }

  async expectChoice(choice: Theme | "system") {
    const { theme } = messages[this.locale];
    await expect(this.button).toHaveAccessibleName(`${theme.legend}: ${theme[choice]}`);
  }

  async choose(choice: Theme | "system") {
    const { theme } = messages[this.locale];
    const wanted = `${theme.legend}: ${theme[choice]}`;
    // A click before the page is interactive does nothing, so each one is checked.
    await expect(async () => {
      if ((await this.button.getAttribute("aria-label")) !== wanted) await this.button.click();
      await expect(this.button).toHaveAccessibleName(wanted, { timeout: 200 });
    }).toPass();
  }
}

/** The header: the site's name, the main navigation, and the language and theme switchers. */
export class SiteHeader {
  readonly root: Locator;
  readonly siteLink: Locator;
  readonly nav: Locator;
  readonly languages: LanguageSwitcher;
  readonly theme: ThemeSwitcher;

  constructor(
    page: Page,
    private readonly locale: Locale,
  ) {
    this.root = page.getByRole("banner");
    this.siteLink = this.root.getByRole("link", { name: "Underplot Society" });
    this.nav = this.root.getByRole("navigation", { name: messages[locale].nav.label });
    this.languages = new LanguageSwitcher(page, locale);
    this.theme = new ThemeSwitcher(page, locale);
  }

  navLink(item: "articles" | "walkthroughs" | "about"): Locator {
    return this.nav.getByRole("link", { name: messages[this.locale].nav[item] });
  }
}

/** The footer: site links, Instagram and the newsletter link. */
export class SiteFooter {
  readonly root: Locator;
  readonly nav: Locator;
  readonly newsletter: Locator;
  readonly instagram: Locator;

  constructor(
    page: Page,
    private readonly locale: Locale,
  ) {
    const text = messages[locale];
    this.root = page.getByRole("contentinfo");
    this.nav = this.root.getByRole("navigation", { name: text.footerNav.label });
    this.newsletter = this.root.getByRole("link", { name: text.newsletter.footer });
    this.instagram = this.root.getByRole("link", { name: "Instagram" });
  }

  navLink(item: "privacy" | "accessibility"): Locator {
    return this.nav.getByRole("link", { name: messages[this.locale].footerNav[item] });
  }
}
