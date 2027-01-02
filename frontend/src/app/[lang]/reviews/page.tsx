import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ReviewsIndex, reviewsMetadata } from "@/components/reviews/ReviewsIndex";
import { isLocale } from "@/i18n/config";
import { reviewsEnabled } from "@/lib/features";
import { parseCategories } from "@/lib/content-api";
import { reviewsPath } from "@/components/reviews/ReviewFilters";
import { withParams } from "@/lib/search";

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/reviews">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang) || !(await reviewsEnabled())) return {};
  const query = await searchParams;
  return reviewsMetadata(lang, parseCategories(query.category) ?? [], query.page, query.q);
}

/** Every review, or those of several kinds (?category=videogames,card-games). */
export default async function ReviewsPage({ params, searchParams }: PageProps<"/[lang]/reviews">) {
  const { lang } = await params;
  if (!isLocale(lang) || !(await reviewsEnabled())) notFound();
  const query = await searchParams;
  const categories = parseCategories(query.category);
  if (categories === null) notFound();
  // One kind has its own page; the address is always the one the filters link to.
  if (categories.length === 1 || (query.category !== undefined && query.category !== categories.join(","))) {
    const text = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);
    redirect(withParams(reviewsPath(lang, categories), { q: text(query.q), page: text(query.page) }));
  }
  return <ReviewsIndex lang={lang} categories={categories} query={query} />;
}
