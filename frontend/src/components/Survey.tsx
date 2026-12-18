import { connection } from "next/server";
import skull from "@/assets/skull.webp";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/dictionaries";
import { loadSurvey } from "@/lib/content";
import { SurveyMark } from "./SurveyMark";
import styles from "./Survey.module.css";

type Labels = Messages["survey"];

const NOTE_ID = "survey-note";

/**
 * The skull at the bottom of every page, there only while a survey is on (set in the
 * panel): a button that opens a note inviting the reader to it. The browser's own
 * popover does the work, so it needs no script, closes with Esc or a click elsewhere,
 * and gives the focus back to the button. A "!" marks a survey the reader has not
 * opened yet (SurveyMark).
 *
 * The form lives on an outside service: the note has a plain link to it, in the same
 * tab, and says that it leaves the site. The site never sees an answer.
 */
export async function SurveyNote({ lang, labels }: { lang: Locale; labels: Labels }) {
  // Read on each request, not at build time: a survey starts and ends without a deploy.
  await connection();
  const result = await loadSurvey(lang);
  if (result.kind !== "ok" || result.data === null) return null;
  const survey = result.data;

  return (
    <>
      <button type="button" popoverTarget={NOTE_ID} title={labels.label} className={styles.button}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={skull.src} alt="" width={skull.width} height={skull.height} className={styles.icon} />
        <span className="visually-hidden">{labels.label}</span>
        <SurveyMark surveyId={survey.id} noteId={NOTE_ID} label={labels.new} />
      </button>
      <section id={NOTE_ID} popover="auto" aria-labelledby="survey-title" className={styles.note}>
        <h2 id="survey-title" className={styles.heading}>
          {survey.title}
        </h2>
        <p className={styles.text}>{survey.text}</p>
        <a href={survey.url} className={styles.cta}>
          {labels.cta}
        </a>
        <p className={styles.leaves}>{labels.note}</p>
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
