import { isLocale } from "@/i18n/config";
import { loadWalkthrough } from "@/lib/content";
import { cameFromInternet } from "@/lib/internal-request";

/** As /internal/article-exists, for a walkthrough page. */
export async function GET(request: Request) {
  if (cameFromInternet(request)) return new Response(null, { status: 404 });

  const params = new URL(request.url).searchParams;
  const locale = params.get("locale");
  const slug = params.get("slug") ?? "";
  if (!isLocale(locale)) return Response.json({ exists: false });

  const result = await loadWalkthrough(locale, slug);
  if (result.kind === "error") return Response.json({ exists: null }, { status: 503 });
  return Response.json({ exists: result.kind === "ok" });
}
