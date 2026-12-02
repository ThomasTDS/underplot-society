import { links } from "@/content/pages/links";
import { getSiteConfig } from "@/seo/site";

/** How long each copy of the file is valid. RFC 9116 asks for less than a year. */
const VALID_DAYS = 180;

/**
 * /.well-known/security.txt (RFC 9116): where to report a vulnerability. Built per
 * request, so the expiry date always lies ahead and never needs updating by hand.
 */
export async function GET() {
  const site = await getSiteConfig();
  const expires = new Date(Date.now() + VALID_DAYS * 24 * 60 * 60 * 1000);
  expires.setUTCHours(0, 0, 0, 0);

  const lines = [
    `Contact: ${links.contact}`,
    `Expires: ${expires.toISOString()}`,
    "Preferred-Languages: pt, en, es",
  ];
  if (site.url) lines.push(`Canonical: ${new URL("/.well-known/security.txt", site.url)}`);

  return new Response(`${lines.join("\n")}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" },
  });
}
