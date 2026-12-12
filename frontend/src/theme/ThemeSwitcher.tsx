"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import type { Messages } from "@/i18n/dictionaries";
import { readThemeChoice, setThemeChoice, subscribeThemeChoice, themeChoices, type ThemeChoice } from "./theme";
import styles from "./ThemeSwitcher.module.css";

export type ThemeLabels = Messages["theme"];

const icons: Record<ThemeChoice, ReactNode> = {
  system: (
    <>
      <circle cx="12" cy="12" r="8.5" fill="none" strokeWidth="2" />
      <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" />
    </>
  ),
  light: (
    <>
      <circle cx="12" cy="12" r="4.5" />
      <path
        d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"
        strokeWidth="2"
      />
    </>
  ),
  dark: <path d="M19.5 14.5A8.5 8.5 0 1 1 10 4a7 7 0 0 0 9.5 10.5z" />,
};

/** One button that goes through automatic, light and dark. Its name says the current choice. */
export function ThemeSwitcher({ labels }: { labels: ThemeLabels }) {
  // The server cannot know the saved choice: automatic is shown until hydration.
  const choice = useSyncExternalStore(subscribeThemeChoice, readThemeChoice, () => "system" as const);
  const next = themeChoices[(themeChoices.indexOf(choice) + 1) % themeChoices.length];
  const name = `${labels.legend}: ${labels[choice]}`;

  return (
    <button type="button" className={styles.button} aria-label={name} title={name} onClick={() => setThemeChoice(next)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
        {icons[choice]}
      </svg>
    </button>
  );
}
