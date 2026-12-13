"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./articles.module.css";

type Edges = { start: boolean; end: boolean };

/**
 * A row of cards that scrolls sideways, one screenful at a time. The row is a plain
 * scrolling list, so it works by touch, trackpad and keyboard (a card that takes the
 * focus scrolls into view) even before the script loads; the arrows come with it.
 * Nothing moves on its own. At either end the arrow stays focusable (aria-disabled,
 * not disabled), so the keyboard focus is never dropped.
 */
export function Carousel({ children, previous, next }: { children: ReactNode; previous: string; next: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState<Edges | null>(null);

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setEdges({
      start: el.scrollLeft <= 1,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
    });
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      resize.disconnect();
    };
  }, [measure]);

  const move = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
  };

  const scrolls = edges !== null && !(edges.start && edges.end);

  return (
    <div className={styles.carousel}>
      <div ref={track} className={styles.track} data-arrows={scrolls ? "" : undefined}>
        {children}
      </div>
      {/* Always in the page, so nothing below jumps when the script arrives; shown
          and usable only once it has, and only if the row does scroll. */}
      <div className={styles.arrows} data-hidden={scrolls ? undefined : ""} inert={!scrolls}>
        <button
          type="button"
          className={styles.arrow}
          aria-label={previous}
          title={previous}
          aria-disabled={edges?.start ?? true}
          onClick={() => !edges?.start && move(-1)}
        >
          <Chevron flip />
        </button>
        <button
          type="button"
          className={styles.arrow}
          aria-label={next}
          title={next}
          aria-disabled={edges?.end ?? true}
          onClick={() => !edges?.end && move(1)}
        >
          <Chevron />
        </button>
      </div>
    </div>
  );
}

function Chevron({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
