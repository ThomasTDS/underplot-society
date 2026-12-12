import { connection } from "next/server";
import { Suspense } from "react";
import { getApiStatus } from "@/lib/api-status";
import { getSiteConfig } from "@/seo/site";
import { ApiStatus, ApiStatusPending, type ApiStatusLabels } from "./ApiStatus";

/**
 * Whether the API is up: for checking staging and the local stack, not for readers.
 * The public production site leaves it out: indexable, and not on this machine (the
 * local stack is indexable too, so the end-to-end tests see production's SEO tags).
 */
export async function SystemStatus({ labels }: { labels: ApiStatusLabels }) {
  const site = await getSiteConfig();
  const local = site.url !== null && ["localhost", "127.0.0.1"].includes(site.url.hostname);
  if (site.indexable && !local) return null;

  return (
    <section aria-labelledby="system-status">
      <h2 id="system-status" className="visually-hidden">
        {labels.heading}
      </h2>
      <Suspense fallback={<ApiStatusPending labels={labels} />}>
        <LiveApiStatus labels={labels} />
      </Suspense>
    </section>
  );
}

async function LiveApiStatus({ labels }: { labels: ApiStatusLabels }) {
  // Checked on every request, never at build time or from a cache.
  await connection();
  const status = await getApiStatus(process.env.API_BASE_URL);

  return <ApiStatus status={status} labels={labels} />;
}
