"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/config";
import { formatRelease } from "@/i18n/format";

/**
 * When something comes out: in Brasília time as the page is sent, then, once the page
 * runs, in the reader's own time if it differs ("12/19/2026 at 6 AM (your time)"). The
 * reader's time zone never leaves the browser.
 */
export function ReleaseTime({
  iso,
  lang,
  labels,
}: {
  iso: string;
  lang: Locale;
  labels: { timeZone: string; localTime: string };
}) {
  const brasilia = `${formatRelease(iso, lang)} (${labels.timeZone})`;
  const [text, setText] = useState(brasilia);

  useEffect(() => {
    let zone: string | undefined;
    try {
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return;
    }
    if (!zone) return;
    const local = formatRelease(iso, lang, zone);
    // Brasília's own readers, and anyone whose clock reads the same, keep "Brasília".
    if (local && local !== formatRelease(iso, lang)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setText(`${local} (${labels.localTime})`);
    }
  }, [iso, lang, labels.localTime]);

  return <time dateTime={iso}>{text}</time>;
}
