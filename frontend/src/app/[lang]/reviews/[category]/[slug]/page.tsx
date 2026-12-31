import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/articles/ArticleBody";
import { CoverImage, FactList, OPENING_COVER_SIZES } from "@/components/articles/ArticleCard";
import { LanguageAlternates } from "@/components/articles/LanguageAlternates";
import { PageViewCounter } from "@/components/PageViewCounter";
import { StructuredData } from "@/components/StructuredData";
import { Typed } from "@/components/typed/Typed";
import { reviewFacts, reviewLabels, reviewPath, ReviewStrip, Verdict, type ReviewLabels } from "@/components/reviews/ReviewCard";
import { ReviewsUnavailable } from "@/components/reviews/ReviewList";
import styles from "@/components/articles/articles.module.css";
import reviewStyles from "@/components/reviews/reviews.module.css";
import { reviewAlternates } from "@/i18n/article-alternates";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { loadReview, loadReviews } from "@/lib/content";
import { isReviewCategory, type ReviewCategory, type ReviewSummary } from "@/lib/content-api";
import { reviewsEnabled } from "@/lib/features";
import { baseMetadata, pageAlternates } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";
import { reviewData } from "@/seo/structured-data";

export async function generateMetadata({ params }: PageProps<"/[lang]/reviews/[category]/[slug]">): Promise<Metadata> {
  const { lang, category, slug } = await params;
  if (!isLocale(lang) || !isReviewCategory(category) || !(await reviewsEnabled())) return {};
  const site = await getSiteConfig();
  const result = await loadReview(lang, slug);
  if (result.kind !== "ok" || result.data.category !== category) {
    return { robots: { index: false, follow: false } };
  }

  const review = result.data;
  const base = baseMetadata(site, lang, review.seo.description);
  const canonical = reviewPath(lang, review);
  const paths = Object.fromEntries(
    Object.entries(review.translations).map(([locale, translated]) => [locale, `/${locale}/reviews/${category}/${translated}`]),
  );

  return {
    ...base,
    title: review.seo.title,
    alternates: pageAlternates(site, canonical, paths, paths.en),
    openGraph: {
      ...base.openGraph,
      type: "article",
      url: canonical,
      title: review.seo.title,
      description: review.seo.description,
      publishedTime: review.publishedAt,
      modifiedTime: review.updatedAt ?? undefined,
      ...(review.cover ? { images: [{ url: review.cover.url, width: review.cover.width, height: review.cover.height, alt: review.cover.alt }] } : {}),
    },
  };
}

/** Rendered inside the layout's Suspense boundary: the slug is request-time data. */
export default async function ReviewPage({ params }: PageProps<"/[lang]/reviews/[category]/[slug]">) {
  const { lang, category, slug } = await params;
  if (!isLocale(lang) || !isReviewCategory(category) || !(await reviewsEnabled())) notFound();

  return <ReviewContent lang={lang} category={category} slug={slug} labels={reviewLabels(getMessages(lang))} />;
}

async function ReviewContent({ lang, category, slug, labels }: { lang: Locale; category: ReviewCategory; slug: string; labels: ReviewLabels }) {
  const [result, latest, site] = await Promise.all([
    loadReview(lang, slug),
    loadReviews(lang, { categories: [category], perPage: 3 }),
    getSiteConfig(),
  ]);
  // A review lives under its own category only.
  if (result.kind === "not-found" || (result.kind === "ok" && result.data.category !== category)) notFound();
  if (result.kind === "error") {
    return (
      <div className={styles.article}>
        <ReviewsUnavailable labels={labels} />
      </div>
    );
  }

  const review = result.data;
  const others = latest.kind === "ok" ? latest.data.items.filter((r) => r.slug !== review.slug).slice(0, 2) : [];

  return (
    <div className={styles.article}>
      {/* Outside the article: its text holds nothing but the writing. */}
      <StructuredData data={reviewData(site, lang, review)} />
      <article>
        <PageViewCounter path={reviewPath(lang, review)} />
        <LanguageAlternates paths={reviewAlternates(category, review.translations)} />
        <header className={styles.opening}>
          <div>
            <ReviewStrip review={review} labels={labels} className={styles.tag} />
            <Typed as="h1" className={styles.articleTitle} text={review.title} speed={40} />
            {review.summary && <p className={styles.lead}>{review.summary}</p>}
          </div>
          {review.cover && (
            <div>
              <CoverImage cover={review.cover} className={styles.openingCover} sizes={OPENING_COVER_SIZES} />
              {review.cover.credit && <p className={reviewStyles.credit}>{review.cover.credit}</p>}
            </div>
          )}
        </header>
        <section className={`${styles.factSheet} ${reviewStyles.sheet}`} aria-labelledby="fact-sheet" data-kind="review">
          <h2 id="fact-sheet" className={styles.factSheetTitle}>
            {labels.facts}
          </h2>
          <FactList facts={reviewFacts(review, lang, labels, "full")} />
        </section>
        <ArticleBody html={review.bodyHtml} />
        <Verdict text={review.verdict} labels={labels} className={reviewStyles.pageVerdict} />
      </article>
      {others.length > 0 && <MoreReviews reviews={others} lang={lang} labels={labels} />}
    </div>
  );
}

function MoreReviews({ reviews, lang, labels }: { reviews: ReviewSummary[]; lang: Locale; labels: ReviewLabels }) {
  return (
    <nav aria-label={labels.more} className={styles.more}>
      {reviews.map((other) => (
        <Link key={other.slug} href={reviewPath(lang, other)} className={styles.moreLink}>
          <span className={styles.moreArea}>{labels.categories[other.category]}</span>
          <span className={styles.moreTitle}>{other.title}</span>
        </Link>
      ))}
    </nav>
  );
}
