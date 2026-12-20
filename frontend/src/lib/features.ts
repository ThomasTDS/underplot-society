import "server-only";
import { connection } from "next/server";
import type { Locale } from "@/i18n/config";
import { loadReviews } from "./content";

/**
 * Reviews are built on staging first: REVIEWS_ENABLED=true shows them. Read at
 * request time, because the same image runs on staging and in production.
 */
export async function reviewsEnabled(): Promise<boolean> {
  await connection();
  return process.env.REVIEWS_ENABLED === "true";
}

/**
 * Whether the site lists reviews at all: the section is on and at least one review is
 * out or scheduled. Each kind's filter follows the same rule (ReviewPage.categories).
 */
export async function reviewsListed(locale: Locale): Promise<boolean> {
  if (!(await reviewsEnabled())) return false;
  const result = await loadReviews(locale, { perPage: 1 });
  // Unknown (API down): listed, so the menu does not flicker with the API.
  if (result.kind !== "ok") return true;
  return result.data.categories.some((c) => c.published > 0 || c.scheduled);
}
