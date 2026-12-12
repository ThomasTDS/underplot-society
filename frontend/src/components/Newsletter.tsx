import { connection } from "next/server";
import raven from "@/assets/raven.webp";
import type { Messages } from "@/i18n/dictionaries";
import { newsletterUrlFrom } from "@/lib/newsletter";
import styles from "./Newsletter.module.css";

type Labels = Messages["newsletter"];

const NOTE_ID = "newsletter-note";

async function newsletterUrl() {
  await connection();
  return newsletterUrlFrom(process.env);
}

/**
 * The raven at the bottom of every page: a button that opens a note about the
 * newsletter. The browser's own popover does the work, so it needs no script, closes
 * with Esc or a click elsewhere, and gives the focus back to the button.
 *
 * The note has a plain link, not Substack's embedded form: an embed would load
 * Substack's scripts and cookies on every page. It opens in the same tab, so the
 * reader is never surprised by a new window, and says where it goes.
 */
export async function NewsletterNote({ labels }: { labels: Labels }) {
  const url = await newsletterUrl();
  if (!url) return null;

  return (
    <>
      <button type="button" popoverTarget={NOTE_ID} aria-label={labels.heading} title={labels.heading} className={styles.raven}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={raven.src} alt="" width={raven.width} height={raven.height} className={styles.ravenImage} />
      </button>
      <section id={NOTE_ID} popover="auto" aria-labelledby="newsletter" className={styles.note}>
        <h2 id="newsletter" className={styles.heading}>
          {labels.heading}
        </h2>
        <p className={styles.text}>{labels.text}</p>
        <a href={url} className={styles.cta}>
          {labels.cta}
        </a>
        <button
          type="button"
          popoverTarget={NOTE_ID}
          popoverTargetAction="hide"
          aria-label={labels.close}
          className={styles.close}
        >
          <span aria-hidden="true">×</span>
        </button>
      </section>
    </>
  );
}

/** The footer's "follow" column; without a newsletter address there is nothing to follow yet. */
export async function NewsletterFooterColumn({
  heading,
  labels,
  headingClass,
  listClass,
}: {
  heading: string;
  labels: Labels;
  headingClass: string;
  listClass: string;
}) {
  const url = await newsletterUrl();
  if (!url) return null;
  return (
    <div>
      <h2 className={headingClass}>{heading}</h2>
      <ul className={listClass}>
        <li>
          <a href={url}>{labels.footer}</a>
        </li>
      </ul>
    </div>
  );
}
