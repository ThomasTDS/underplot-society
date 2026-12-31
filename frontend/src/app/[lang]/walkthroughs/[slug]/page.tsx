import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/articles/ArticleBody";
import { CoverImage, OPENING_COVER_SIZES } from "@/components/articles/ArticleCard";
import { LanguageAlternates } from "@/components/articles/LanguageAlternates";
import { PageViewCounter } from "@/components/PageViewCounter";
import { StructuredData } from "@/components/StructuredData";
import { Typed } from "@/components/typed/Typed";
import { GameDetails } from "@/components/walkthroughs/GameDetails";
import { TableOfContents } from "@/components/walkthroughs/TableOfContents";
import { walkthroughLabels, WalkthroughStrip, type WalkthroughLabels } from "@/components/walkthroughs/WalkthroughCard";
import { WalkthroughsUnavailable } from "@/components/walkthroughs/WalkthroughList";
import styles from "@/components/articles/articles.module.css";
import walkthroughStyles from "@/components/walkthroughs/walkthroughs.module.css";
import { walkthroughAlternates } from "@/i18n/article-alternates";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { formatDate } from "@/i18n/format";
import { loadWalkthrough, loadWalkthroughs } from "@/lib/content";
import type { WalkthroughSummary } from "@/lib/content-api";
import { baseMetadata, pageAlternates } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";
import { walkthroughData } from "@/seo/structured-data";

export async function generateMetadata({ params }: PageProps<"/[lang]/walkthroughs/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const site = await getSiteConfig();
  const result = await loadWalkthrough(lang, slug);
  if (result.kind !== "ok") {
    return { robots: { index: false, follow: false } };
  }

  const walkthrough = result.data;
  const base = baseMetadata(site, lang, walkthrough.seo.description);
  const canonical = `/${lang}/walkthroughs/${walkthrough.slug}`;
  const paths = Object.fromEntries(
    Object.entries(walkthrough.translations).map(([locale, translated]) => [locale, `/${locale}/walkthroughs/${translated}`]),
  );

  return {
    ...base,
    title: walkthrough.seo.title,
    alternates: pageAlternates(site, canonical, paths, paths.en),
    openGraph: {
      ...base.openGraph,
      type: "article",
      url: canonical,
      title: walkthrough.seo.title,
      description: walkthrough.seo.description,
      publishedTime: walkthrough.publishedAt,
      modifiedTime: walkthrough.updatedAt ?? undefined,
      ...(walkthrough.cover
        ? { images: [{ url: walkthrough.cover.url, width: walkthrough.cover.width, height: walkthrough.cover.height, alt: walkthrough.cover.alt }] }
        : {}),
    },
  };
}

/** Rendered inside the layout's Suspense boundary: the slug is request-time data. */
export default async function WalkthroughPage({ params }: PageProps<"/[lang]/walkthroughs/[slug]">) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();

  return <WalkthroughContent lang={lang} slug={slug} labels={walkthroughLabels(getMessages(lang))} />;
}

async function WalkthroughContent({ lang, slug, labels }: { lang: Locale; slug: string; labels: WalkthroughLabels }) {
  const [result, latest, site] = await Promise.all([loadWalkthrough(lang, slug), loadWalkthroughs(lang, { perPage: 3 }), getSiteConfig()]);
  if (result.kind === "not-found") notFound();
  if (result.kind === "error") {
    return (
      <div className={styles.article}>
        <WalkthroughsUnavailable labels={labels} />
      </div>
    );
  }

  const walkthrough = result.data;
  const others = latest.kind === "ok" ? latest.data.items.filter((w) => w.slug !== walkthrough.slug).slice(0, 2) : [];

  return (
    <div className={styles.article}>
      {/* Outside the article: its text holds nothing but the writing. */}
      <StructuredData data={walkthroughData(site, lang, walkthrough)} />
      <article>
        <PageViewCounter path={`/${lang}/walkthroughs/${slug}`} />
        <LanguageAlternates paths={walkthroughAlternates(walkthrough.translations)} />
        <header className={styles.opening}>
          <div>
            {(walkthrough.number !== null || walkthrough.platform) && (
              <WalkthroughStrip walkthrough={walkthrough} labels={labels} className={styles.tag} />
            )}
            <Typed as="h1" className={styles.articleTitle} text={walkthrough.title} speed={40} />
            {walkthrough.summary && <p className={styles.lead}>{walkthrough.summary}</p>}
            <p className={styles.meta}>
              {labels.published} <time dateTime={walkthrough.publishedAt}>{formatDate(walkthrough.publishedAt, lang)}</time>
            </p>
          </div>
          {walkthrough.cover && <CoverImage cover={walkthrough.cover} className={styles.openingCover} sizes={OPENING_COVER_SIZES} />}
        </header>
        <GameDetails game={walkthrough.game} labels={labels} />
        {walkthrough.toc.length > 0 ? (
          <div className={walkthroughStyles.reading}>
            <TableOfContents entries={walkthrough.toc} label={labels.contents} />
            <ArticleBody html={walkthrough.bodyHtml} />
          </div>
        ) : (
          <ArticleBody html={walkthrough.bodyHtml} />
        )}
      </article>
      {others.length > 0 && <MoreWalkthroughs walkthroughs={others} lang={lang} labels={labels} />}
    </div>
  );
}

function MoreWalkthroughs({ walkthroughs, lang, labels }: { walkthroughs: WalkthroughSummary[]; lang: Locale; labels: WalkthroughLabels }) {
  return (
    <nav aria-label={labels.more} className={styles.more}>
      {walkthroughs.map((other) => (
        <Link key={other.slug} href={`/${lang}/walkthroughs/${other.slug}`} className={styles.moreLink}>
          {other.platform && <span className={styles.moreArea}>{other.platform}</span>}
          <span className={styles.moreTitle}>{other.title}</span>
        </Link>
      ))}
    </nav>
  );
}
