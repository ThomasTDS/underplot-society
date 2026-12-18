"use client";

import { useEffect, useState } from "react";
import styles from "./Survey.module.css";

/** Where the browser keeps the last survey opened. Never sent to the site. */
export const SEEN_KEY = "survey-seen";

function seen(surveyId: number): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === String(surveyId);
  } catch {
    return false;
  }
}

/**
 * The "!" on the survey button, until the reader opens this survey's note. The
 * browser remembers the survey's id, so a new survey brings the mark back. Shown
 * only after the page loads, so a reader who already opened it never sees it flash.
 */
export function SurveyMark({ surveyId, noteId, label }: { surveyId: number; noteId: string; label: string }) {
  const [unseen, setUnseen] = useState(false);

  useEffect(() => {
    // Read after hydration: localStorage does not exist on the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUnseen(!seen(surveyId));

    const note = document.getElementById(noteId);
    const onToggle = (event: Event) => {
      if ((event as ToggleEvent).newState !== "open") return;
      try {
        localStorage.setItem(SEEN_KEY, String(surveyId));
      } catch {
        // Storage refused (private mode, full): the mark just stays.
      }
      setUnseen(false);
    };
    note?.addEventListener("toggle", onToggle);
    return () => note?.removeEventListener("toggle", onToggle);
  }, [surveyId, noteId]);

  if (!unseen) return null;
  return (
    <>
      <span className={styles.mark} aria-hidden="true">
        !
      </span>
      <span className="visually-hidden">, {label}</span>
    </>
  );
}
