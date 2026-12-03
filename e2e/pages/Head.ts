import type { Locator, Page } from "@playwright/test";

/** The document head as search engines and link previews read it. */
export class Head {
  readonly canonical: Locator;

  constructor(private readonly page: Page) {
    this.canonical = page.locator('link[rel="canonical"]');
  }

  /** A <meta> by name or property (robots, description, og:image...). */
  meta(key: string): Locator {
    return this.page.locator(`meta[name="${key}"], meta[property="${key}"]`).first();
  }

  /** The first <meta name="..."> whose content contains the given text. */
  metaContaining(name: string, text: string): Locator {
    return this.page.locator(`meta[name="${name}"][content*="${text}"]`).first();
  }

  /** The hreflang alternates, as { "pt-BR": "https://..." }. */
  async hreflangs(): Promise<Record<string, string | null>> {
    const entries = await this.page
      .locator('link[rel="alternate"][hreflang]')
      .evaluateAll((els) => els.map((el) => [el.getAttribute("hreflang"), el.getAttribute("href")]));
    return Object.fromEntries(entries);
  }
}
