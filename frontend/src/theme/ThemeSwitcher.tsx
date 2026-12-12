"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import type { Messages } from "@/i18n/dictionaries";
import { readThemeChoice, setThemeChoice, subscribeThemeChoice, themeChoices, type ThemeChoice } from "./theme";
import styles from "./ThemeSwitcher.module.css";

export type ThemeLabels = Messages["theme"];

// Thin outlines, like the logo's line drawing. Automatic is a circle half filled.
const icons: Record<ThemeChoice, ReactNode> = {
  system: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4a8 8 0 0 1 0 16z" className={styles.filled} />
    </>
  ),
  light: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
    </>
  ),
  dark: <path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.5 6.5 0 0 0 10.1 10.1z" />,
};

/** One button that goes through automatic, light and dark. Its name says the current choice. */
export function ThemeSwitcher({ labels }: { labels: ThemeLabels }) {
  // The server cannot know the saved choice: automatic is shown until hydration.
  const choice = useSyncExternalStore(subscribeThemeChoice, readThemeChoice, () => "system" as const);
  const next = themeChoices[(themeChoices.indexOf(choice) + 1) % themeChoices.length];
  const name = `${labels.legend}: ${labels[choice]}`;

  return (
    <button type="button" className={styles.button} aria-label={name} title={name} onClick={() => setThemeChoice(next)}>
      {/* All three are drawn; CSS shows the one for the saved theme, which the head
          script marks on <html> before the first paint. React only knows it after
          hydration, so picking the icon here made it flash on every page load. */}
      {themeChoices.map((option) => (
        <svg key={option} viewBox="0 0 24 24" aria-hidden="true" className={styles.icon} data-icon={option}>
          {icons[option]}
        </svg>
      ))}
    </button>
  );
}
