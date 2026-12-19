"use client";

import { useEffect, useState } from "react";
import styles from "./BackToTop.module.css";

/** How long the trip to the top takes: one quick, direct movement. */
const DURATION = 300;

function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

/**
 * Goes back to the top of the page. Shows once the reader is a screen down (long
 * walkthroughs, mostly). One quick scroll, or an instant jump for readers who ask for
 * less motion; then the keyboard starts again from the top of the page too.
 */
export function BackToTop({ label }: { label: string }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setShown(window.scrollY > window.innerHeight);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  function toTop() {
    const start = window.scrollY;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Focus at the start of the page: the next Tab reaches the skip link.
    const body = document.body;
    body.tabIndex = -1;
    body.focus({ preventScroll: true });
    body.addEventListener("blur", () => body.removeAttribute("tabindex"), { once: true });

    if (still || start === 0) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    const began = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / DURATION);
      window.scrollTo({ top: Math.round(start * (1 - easeOut(t))), behavior: "instant" });
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  return (
    <button type="button" className={styles.button} onClick={toTop} hidden={!shown} aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" />
      </svg>
    </button>
  );
}
