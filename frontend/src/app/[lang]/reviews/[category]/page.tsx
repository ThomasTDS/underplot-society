import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewsIndex, reviewsMetadata } from "@/components/reviews/ReviewsIndex";
import { isLocale } from "@/i18n/config";
import { isReviewCategory } from "@/lib/content-api";
import { reviewsEnabled } from "@/lib/features";

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/reviews/[category]">): Promise<Metadata> {
  const { lang, category } = await params;
  if (!isLocale(lang) || !isReviewCategory(category) || !(await reviewsEnabled())) return {};
  return reviewsMetadata(lang, [category], (await searchParams).page);
}

/** The reviews of one kind: the same page, filtered. */
export default async function ReviewCategoryPage({ params, searchParams }: PageProps<"/[lang]/reviews/[category]">) {
  const { lang, category } = await params;
  if (!isLocale(lang) || !isReviewCategory(category) || !(await reviewsEnabled())) notFound();
  return <ReviewsIndex lang={lang} categories={[category]} query={await searchParams} />;
}
