/**
 * RSS 2.0, one feed per language: the newest articles, walkthroughs and reviews
 * together, newest first. Plain text only (titles and summaries), so any reader
 * shows it the same way.
 */

export type FeedItem = {
  title: string;
  /** Absolute address of the page. */
  link: string;
  summary: string;
  /** The section's name: "Artigos", "Guias", "Reviews". */
  section: string;
  publishedAt: string;
};

export type Feed = {
  title: string;
  /** Absolute address of the site in this language. */
  link: string;
  /** Absolute address of the feed itself. */
  self: string;
  description: string;
  /** The language as HTML writes it: "pt-BR". */
  language: string;
  items: FeedItem[];
};

/** How many items a feed carries. */
export const FEED_SIZE = 20;

const escape = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

/** The newest items first, at most FEED_SIZE of them. */
export function newestFirst(items: FeedItem[]): FeedItem[] {
  return [...items]
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, FEED_SIZE);
}

export function feedXml(feed: Feed): string {
  const items = newestFirst(feed.items);
  const updated = items[0]?.publishedAt;
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "<channel>",
    `<title>${escape(feed.title)}</title>`,
    `<link>${escape(feed.link)}</link>`,
    `<atom:link href="${escape(feed.self)}" rel="self" type="application/rss+xml"/>`,
    `<description>${escape(feed.description)}</description>`,
    `<language>${escape(feed.language)}</language>`,
    ...(updated ? [`<lastBuildDate>${new Date(updated).toUTCString()}</lastBuildDate>`] : []),
    ...items.map((item) =>
      [
        "<item>",
        `<title>${escape(item.title)}</title>`,
        `<link>${escape(item.link)}</link>`,
        `<guid isPermaLink="true">${escape(item.link)}</guid>`,
        `<pubDate>${new Date(item.publishedAt).toUTCString()}</pubDate>`,
        `<category>${escape(item.section)}</category>`,
        `<description>${escape(item.summary)}</description>`,
        "</item>",
      ].join(""),
    ),
    "</channel>",
    "</rss>",
  ];
  return `${lines.join("\n")}\n`;
}
