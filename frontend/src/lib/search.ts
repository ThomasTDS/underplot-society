/** What the API takes: 2 to 100 characters. */
export const SEARCH_MIN = 2;
export const SEARCH_MAX = 100;

/**
 * The words searched for, from ?q=: none when absent, blank or too short to search
 * (the list then shows whole), cut to the longest the API takes, and null when the
 * address is not one the form makes (?q=a&q=b).
 */
export function parseSearch(value: string | string[] | undefined): string | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== "string") return null;
  const words = value.trim().replace(/\s+/g, " ").slice(0, SEARCH_MAX).trim();
  return words.length >= SEARCH_MIN ? words : undefined;
}

/** The address with these parameters added (those without a value left out). */
export function withParams(href: string, params: Record<string, string | number | undefined>): string {
  const [path, query = ""] = href.split("?", 2);
  const search = new URLSearchParams(query);
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined) search.set(name, String(value));
  }
  const qs = search.toString().replace(/%2C/gi, ",");
  return qs ? `${path}?${qs}` : path;
}

/** Cards on a page of a list: 12 fill two, three or four columns alike. */
export const LIST_PAGE_SIZE = 12;

/**
 * How many items the first page of a list holds when the "coming soon" card opens it:
 * one fewer, so the page still shows an even 12 cards.
 */
export const FIRST_WITH_UPCOMING = LIST_PAGE_SIZE - 1;
