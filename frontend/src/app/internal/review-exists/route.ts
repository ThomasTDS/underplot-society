import { isLocale } from "@/i18n/config";
import { loadReview } from "@/lib/content";
import { isReviewCategory } from "@/lib/content-api";
import { reviewsEnabled } from "@/lib/features";
import { cameFromInternet } from "@/lib/internal-request";

/** As /internal/article-exists, for a review page: the review, under its own kind. */
export async function GET(request: Request) {
  if (cameFromInternet(request)) return new Response(null, { status: 404 });

  const params = new URL(request.url).searchParams;
  const locale = params.get("locale");
  const category = params.get("category");
  const slug = params.get("slug") ?? "";
  if (!isLocale(locale) || !isReviewCategory(category) || !(await reviewsEnabled())) return Response.json({ exists: false });

  const result = await loadReview(locale, slug);
  if (result.kind === "error") return Response.json({ exists: null }, { status: 503 });
  return Response.json({ exists: result.kind === "ok" && result.data.category === category });
}
