import type { ReviewCategory } from "@/lib/content-api";
import { locales, type Locale } from "./config";

/** Query that tells the article list the reader came from an article missing in its language. */
export const NOT_IN_LANGUAGE = "unavailable=article";

/**
 * Where the language switcher sends the reader from an article: its own page in
 * each language it is published in, otherwise that language's article list, which
 * then says why (a fallback notice instead of a 404).
 */
export function articleAlternates(translations: Partial<Record<Locale, string>>): Record<Locale, string> {
  return Object.fromEntries(
    locales.map((locale) => {
      const slug = translations[locale];
      return [locale, slug ? `/${locale}/articles/${slug}` : `/${locale}/articles?${NOT_IN_LANGUAGE}`];
    }),
  ) as Record<Locale, string>;
}

/** Query that tells the walkthrough list the reader came from a walkthrough missing in its language. */
export const WALKTHROUGH_NOT_IN_LANGUAGE = "unavailable=walkthrough";

/** As articleAlternates, for a walkthrough: its page, or that language's walkthrough list. */
export function walkthroughAlternates(translations: Partial<Record<Locale, string>>): Record<Locale, string> {
  return Object.fromEntries(
    locales.map((locale) => {
      const slug = translations[locale];
      return [locale, slug ? `/${locale}/walkthroughs/${slug}` : `/${locale}/walkthroughs?${WALKTHROUGH_NOT_IN_LANGUAGE}`];
    }),
  ) as Record<Locale, string>;
}

/** Query that tells a review list the reader came from a review missing in its language. */
export const REVIEW_NOT_IN_LANGUAGE = "unavailable=review";

/** As articleAlternates, for a review: its page, or that language's list of its category. */
export function reviewAlternates(category: ReviewCategory, translations: Partial<Record<Locale, string>>): Record<Locale, string> {
  return Object.fromEntries(
    locales.map((locale) => {
      const slug = translations[locale];
      const list = `/${locale}/reviews/${category}`;
      return [locale, slug ? `${list}/${slug}` : `${list}?${REVIEW_NOT_IN_LANGUAGE}`];
    }),
  ) as Record<Locale, string>;
}
