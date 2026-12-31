import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/articles/ArticleBody";
import Link from "next/link";
import { ArticleMeta, ArticleTag, CoverImage, FactList, OPENING_COVER_SIZES } from "@/components/articles/ArticleCard";
import { ArticlesUnavailable } from "@/components/articles/ArticleList";
import { LanguageAlternates } from "@/components/articles/LanguageAlternates";
import styles from "@/components/articles/articles.module.css";
import { articleAlternates } from "@/i18n/article-alternates";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages, type Messages } from "@/i18n/dictionaries";
import { loadArticle, loadArticles } from "@/lib/content";
import type { ArticleSummary } from "@/lib/content-api";
import { Typed } from "@/components/typed/Typed";
import { PageViewCounter } from "@/components/PageViewCounter";
import { StructuredData } from "@/components/StructuredData";
import { baseMetadata, pageAlternates } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";
import { articleData } from "@/seo/structured-data";

export async function generateMetadata({ params }: PageProps<"/[lang]/articles/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const site = await getSiteConfig();
  const result = await loadArticle(lang, slug);
  if (result.kind !== "ok") {
    return { robots: { index: false, follow: false } };
  }

  const article = result.data;
  const base = baseMetadata(site, lang, article.seo.description);
  const canonical = `/${lang}/articles/${article.slug}`;
  const paths = Object.fromEntries(
    Object.entries(article.translations).map(([locale, translated]) => [locale, `/${locale}/articles/${translated}`]),
  );

  return {
    ...base,
    title: article.seo.title,
    // x-default: the English version, if there is one.
    alternates: pageAlternates(site, canonical, paths, paths.en),
    openGraph: {
      ...base.openGraph,
      type: "article",
      url: canonical,
      title: article.seo.title,
      description: article.seo.description,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt ?? undefined,
      section: article.area?.name,
      ...(article.cover
        ? { images: [{ url: article.cover.url, width: article.cover.width, height: article.cover.height, alt: article.cover.alt }] }
        : {}),
    },
  };
}

/** Rendered inside the layout's Suspense boundary: the slug is request-time data. */
export default async function ArticlePage({ params }: PageProps<"/[lang]/articles/[slug]">) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();

  return <ArticleContent lang={lang} slug={slug} labels={getMessages(lang).articles} />;
}

async function ArticleContent({ lang, slug, labels }: { lang: Locale; slug: string; labels: Messages["articles"] }) {
  const [result, latest, site] = await Promise.all([loadArticle(lang, slug), loadArticles(lang, { perPage: 3 }), getSiteConfig()]);
  if (result.kind === "not-found") notFound();
  if (result.kind === "error") {
    return (
      <div className={styles.article}>
        <ArticlesUnavailable labels={labels} />
      </div>
    );
  }

  const article = result.data;
  const alternates = articleAlternates(article.translations);
  // Two other recent articles to go on with; none if the list cannot be read.
  const others = latest.kind === "ok" ? latest.data.items.filter((a) => a.slug !== article.slug).slice(0, 2) : [];

  return (
    <div className={styles.article}>
      {/* Outside the article: its text holds nothing but the writing. */}
      <StructuredData data={articleData(site, lang, article)} />
      <article>
        {/* Only an article that exists is counted. */}
        <PageViewCounter path={`/${lang}/articles/${slug}`} />
        <LanguageAlternates paths={alternates} />
        <header className={styles.opening}>
          <div>
            <ArticleTag article={article} lang={lang} labels={labels} />
            <Typed as="h1" className={styles.articleTitle} text={article.title} speed={40} />
            {article.summary && <p className={styles.lead}>{article.summary}</p>}
            <ArticleMeta article={article} lang={lang} labels={labels} />
          </div>
          {article.cover && <CoverImage cover={article.cover} className={styles.openingCover} sizes={OPENING_COVER_SIZES} />}
        </header>
        {article.facts.length > 0 ? (
          <div className={styles.reading}>
            <aside className={styles.factSheet} aria-labelledby="fact-sheet">
              <h2 id="fact-sheet" className={styles.factSheetTitle}>
                {labels.facts}
              </h2>
              <FactList facts={article.area ? [...article.facts, { label: labels.area, value: article.area.name }] : article.facts} />
            </aside>
            <ArticleBody html={article.bodyHtml} />
          </div>
        ) : (
          <ArticleBody html={article.bodyHtml} />
        )}
      </article>
      {others.length > 0 && <MoreArticles articles={others} lang={lang} labels={labels} />}
    </div>
  );
}

function MoreArticles({ articles, lang, labels }: { articles: ArticleSummary[]; lang: Locale; labels: Messages["articles"] }) {
  return (
    <nav aria-label={labels.more} className={styles.more}>
      {articles.map((other) => (
        <Link key={other.slug} href={`/${lang}/articles/${other.slug}`} className={styles.moreLink}>
          {other.area && <span className={styles.moreArea}>{other.area.name}</span>}
          <span className={styles.moreTitle}>{other.title}</span>
        </Link>
      ))}
    </nav>
  );
}
