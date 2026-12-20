import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageViewCounter } from "@/components/PageViewCounter";
import { Typed } from "@/components/typed/Typed";
import { reviewLabels } from "@/components/reviews/ReviewCard";
import { ReviewSections } from "@/components/reviews/ReviewSections";
import styles from "@/components/articles/articles.module.css";
import { isLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { reviewsEnabled } from "@/lib/features";
import { baseMetadata, pageAlternates, samePathInEveryLanguage } from "@/seo/metadata";
import { getSiteConfig } from "@/seo/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/reviews">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang) || !(await reviewsEnabled())) return {};
  const site = await getSiteConfig();
  const heading = getMessages(lang).reviews.heading;
  const base = baseMetadata(site, lang, getMessages(lang).home.tagline);

  return {
    ...base,
    title: heading,
    alternates: pageAlternates(site, `/${lang}/reviews`, samePathInEveryLanguage("/reviews"), "/reviews"),
    openGraph: { ...base.openGraph, url: `/${lang}/reviews`, title: heading },
  };
}

/** The three categories, each leading to its own list of reviews. */
export default async function ReviewsPage({ params }: PageProps<"/[lang]/reviews">) {
  const { lang } = await params;
  if (!isLocale(lang) || !(await reviewsEnabled())) notFound();
  const labels = reviewLabels(getMessages(lang));

  return (
    <div className={styles.page}>
      <PageViewCounter path={`/${lang}/reviews`} />
      <Typed as="h1" className={styles.pageTitle} text={labels.heading} />
      <ReviewSections lang={lang} labels={labels} />
    </div>
  );
}
