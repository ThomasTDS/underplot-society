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
 *
 * Covers far along the row wait (CoverImage's `deferred`): each loads once its card
 * comes within one row's width of the visible part, so a phone downloads the covers it
 * can reach soon, not every card's.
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

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const waiting = Array.from(el.querySelectorAll<HTMLImageElement>("img[data-src]"));
    if (waiting.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          loadCover(entry.target as HTMLImageElement);
          observer.unobserve(entry.target);
        }
      },
      { root: el, rootMargin: "0px 100% 0px 100%" },
    );
    waiting.forEach((img) => observer.observe(img));
    return () => observer.disconnect();
  }, []);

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

/** Gives a waiting cover its address (data-srcset first, so the browser picks a size once). */
function loadCover(img: HTMLImageElement) {
  const { src, srcset } = img.dataset;
  if (srcset) img.srcset = srcset;
  if (src) img.src = src;
  img.removeAttribute("data-src");
  img.removeAttribute("data-srcset");
}

function Chevron({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
