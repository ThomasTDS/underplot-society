"use client";

import { Children, useState, type ReactNode } from "react";
import type { Messages } from "@/i18n/dictionaries";
import { fill } from "@/i18n/format";
import styles from "./articles.module.css";

/**
 * Takes turns among the articles due at the same time, one at a time, with arrows
 * and a "1 of 3" count read out when it changes. It never moves on its own. With one
 * article, or before the script loads, only the first shows and there are no arrows
 * (an empty row keeps their place, to line up with the carousel beside it).
 */
export function UpcomingRotator({ children, labels }: { children: ReactNode; labels: Messages["upcoming"] }) {
  const slides = Children.toArray(children);
  const [current, setCurrent] = useState(0);
  const total = slides.length;
  const go = (step: 1 | -1) => setCurrent((i) => (i + step + total) % total);

  return (
    <>
      {slides.map((slide, i) => (
        <div key={i} className={styles.upcomingSlide} hidden={i !== current}>
          {slide}
        </div>
      ))}
      {total === 1 && <div className={styles.upcomingControls} aria-hidden="true" />}
      {total > 1 && (
        <div className={styles.upcomingControls}>
          <button type="button" className={styles.arrow} aria-label={labels.previous} title={labels.previous} onClick={() => go(-1)}>
            <Chevron flip />
          </button>
          <p className={styles.upcomingCount} aria-live="polite">
            {fill(labels.position, { current: current + 1, total })}
          </p>
          <button type="button" className={styles.arrow} aria-label={labels.next} title={labels.next} onClick={() => go(1)}>
            <Chevron />
          </button>
        </div>
      )}
    </>
  );
}

function Chevron({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
