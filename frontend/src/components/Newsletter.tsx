import { connection } from "next/server";
import type { Messages } from "@/i18n/dictionaries";
import { newsletterUrlFrom } from "@/lib/newsletter";

type Labels = Messages["newsletter"];

/**
 * The newsletter's line in the footer's "follow" column; none without an address.
 * A plain link to Substack, not its embedded form: an embed would load Substack's
 * scripts and cookies on every page.
 */
export async function NewsletterFooterLink({ labels }: { labels: Labels }) {
  await connection();
  const url = newsletterUrlFrom(process.env);
  if (!url) return null;
  return (
    <li>
      <a href={url}>{labels.footer}</a>
    </li>
  );
}
