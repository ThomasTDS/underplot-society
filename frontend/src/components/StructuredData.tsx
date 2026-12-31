import { serializeStructuredData, type StructuredData as Data } from "@/seo/structured-data";

/** schema.org data for search engines; nothing when there is none (no site URL). */
export function StructuredData({ data }: { data: Data | null }) {
  if (!data) return null;
  // A data block, never run: the text is escaped by serializeStructuredData.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeStructuredData(data) }} />;
}
