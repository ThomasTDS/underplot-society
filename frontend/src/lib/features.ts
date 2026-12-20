import "server-only";
import { connection } from "next/server";

/**
 * Reviews are built on staging first: REVIEWS_ENABLED=true shows them. Read at
 * request time, because the same image runs on staging and in production.
 */
export async function reviewsEnabled(): Promise<boolean> {
  await connection();
  return process.env.REVIEWS_ENABLED === "true";
}
