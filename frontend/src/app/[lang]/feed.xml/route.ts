import { htmlLang, isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { FEED_SIZE, feedXml, type FeedItem } from "@/lib/feed";
import { loadArticles, loadReviews, loadWalkthroughs } from "@/lib/content";
import { reviewsEnabled } from "@/lib/features";
import { SITE_NAME } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";

/**
 * /en/feed.xml, /pt-br/feed.xml, /es/feed.xml: the newest articles, walkthroughs and
 * (once the section is on) reviews in that language. A section that fails to load is
 * left out rather than failing the whole feed.
 */
export async function GET(request: Request, { params }: RouteContext<"/[lang]/feed.xml">) {
  const { lang } = await params;
  if (!isLocale(lang)) return new Response("Not found", { status: 404 });

  const site = await getSiteConfig();
  const origin = site.url ?? new URL(request.url).origin;
  const absolute = (path: string) => new URL(path, origin).toString();
  const messages = getMessages(lang);

  const items = await latest(lang, absolute, messages.nav);

  return new Response(
    feedXml({
      title: `${SITE_NAME} (${htmlLang[lang]})`,
      link: absolute(`/${lang}`),
      self: absolute(`/${lang}/feed.xml`),
      description: messages.home.tagline,
      language: htmlLang[lang],
      items,
    }),
    {
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": "public, max-age=600",
        // Readers fetch the feed; search engines index the pages it points to.
        "X-Robots-Tag": "noindex",
      },
    },
  );
}

async function latest(
  lang: Locale,
  absolute: (path: string) => string,
  nav: { articles: string; walkthroughs: string; reviews: string },
): Promise<FeedItem[]> {
  const page = { page: 1, perPage: FEED_SIZE };
  const [articles, walkthroughs, reviews] = await Promise.all([
    loadArticles(lang, page),
    loadWalkthroughs(lang, page),
    reviewsEnabled().then((on) => (on ? loadReviews(lang, page) : null)),
  ]);

  const items: FeedItem[] = [];
  if (articles.kind === "ok") {
    for (const a of articles.data.items) {
      items.push({ title: a.title, link: absolute(`/${lang}/articles/${a.slug}`), summary: a.summary, section: nav.articles, publishedAt: a.publishedAt });
    }
  }
  if (walkthroughs.kind === "ok") {
    for (const w of walkthroughs.data.items) {
      items.push({ title: w.title, link: absolute(`/${lang}/walkthroughs/${w.slug}`), summary: w.summary, section: nav.walkthroughs, publishedAt: w.publishedAt });
    }
  }
  if (reviews?.kind === "ok") {
    for (const r of reviews.data.items) {
      items.push({ title: r.title, link: absolute(`/${lang}/reviews/${r.category}/${r.slug}`), summary: r.summary, section: nav.reviews, publishedAt: r.publishedAt });
    }
  }
  return items;
}
