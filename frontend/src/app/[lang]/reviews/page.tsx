import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ReviewsIndex, reviewsMetadata } from "@/components/reviews/ReviewsIndex";
import { isLocale } from "@/i18n/config";
import { reviewsEnabled } from "@/lib/features";
import { parseCategories } from "@/lib/content-api";
import { reviewsPath } from "@/components/reviews/ReviewFilters";

export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/reviews">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang) || !(await reviewsEnabled())) return {};
  const query = await searchParams;
  return reviewsMetadata(lang, parseCategories(query.category) ?? [], query.page);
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
    const page = typeof query.page === "string" ? query.page : undefined;
    const path = reviewsPath(lang, categories);
    redirect(page ? `${path}${path.includes("?") ? "&" : "?"}page=${encodeURIComponent(page)}` : path);
  }
  return <ReviewsIndex lang={lang} categories={categories} query={query} />;
}
