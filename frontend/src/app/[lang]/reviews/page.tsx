import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewsIndex, reviewsMetadata } from "@/components/reviews/ReviewsIndex";
import { isLocale } from "@/i18n/config";
import { reviewsEnabled } from "@/lib/features";

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/reviews">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang) || !(await reviewsEnabled())) return {};
  return reviewsMetadata(lang, undefined, (await searchParams).page);
}

/** Every review, of every kind. */
export default async function ReviewsPage({ params, searchParams }: PageProps<"/[lang]/reviews">) {
  const { lang } = await params;
  if (!isLocale(lang) || !(await reviewsEnabled())) notFound();
  return <ReviewsIndex lang={lang} category={undefined} query={await searchParams} />;
}
