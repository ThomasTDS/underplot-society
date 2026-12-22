import { describe, expect, it } from "vitest";
import { FEED_SIZE, feedXml, newestFirst, type FeedItem } from "./feed";

const item = (n: number, publishedAt: string): FeedItem => ({
  title: `Title ${n}`,
  link: `https://example.com/en/articles/t-${n}`,
  summary: `Summary ${n}.`,
  section: "Articles",
  publishedAt,
});

const feed = (items: FeedItem[]) =>
  feedXml({
    title: "Site",
    link: "https://example.com/en",
    self: "https://example.com/en/feed.xml",
    description: "Beneath the Surface.",
    language: "en",
    items,
  });

describe("feed", () => {
  it("puts the newest first and keeps only the latest ones", () => {
    const items = Array.from({ length: FEED_SIZE + 5 }, (_, i) => item(i, new Date(Date.UTC(2026, 0, i + 1)).toISOString()));
    const kept = newestFirst(items);
    expect(kept).toHaveLength(FEED_SIZE);
    expect(kept[0].title).toBe(`Title ${FEED_SIZE + 4}`);
    expect(kept.at(-1)!.title).toBe("Title 5");
  });

  it("writes an RSS 2.0 channel with each item's link, date and section", () => {
    const xml = feed([item(1, "2026-12-01T11:00:00Z")]);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"')).toBe(true);
    expect(xml).toContain('<atom:link href="https://example.com/en/feed.xml" rel="self" type="application/rss+xml"/>');
    expect(xml).toContain("<language>en</language>");
    expect(xml).toContain("<lastBuildDate>Tue, 01 Dec 2026 11:00:00 GMT</lastBuildDate>");
    expect(xml).toContain(
      '<item><title>Title 1</title><link>https://example.com/en/articles/t-1</link><guid isPermaLink="true">https://example.com/en/articles/t-1</guid><pubDate>Tue, 01 Dec 2026 11:00:00 GMT</pubDate><category>Articles</category><description>Summary 1.</description></item>',
    );
  });

  it("escapes what would break the XML", () => {
    const xml = feed([{ ...item(1, "2026-12-01T11:00:00Z"), title: `Tom & "Jerry" <b>'s</b>` }]);
    expect(xml).toContain("<title>Tom &amp; &quot;Jerry&quot; &lt;b&gt;&apos;s&lt;/b&gt;</title>");
  });

  it("is a valid empty channel when nothing is out", () => {
    const xml = feed([]);
    expect(xml).not.toContain("<item>");
    expect(xml).not.toContain("lastBuildDate");
    expect(xml.trimEnd().endsWith("</channel>\n</rss>")).toBe(true);
  });
});
