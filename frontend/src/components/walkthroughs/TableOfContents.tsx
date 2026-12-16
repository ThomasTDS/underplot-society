"use client";

import { useEffect, useRef, useState } from "react";
import type { TocEntry } from "@/lib/content-api";
import styles from "./walkthroughs.module.css";

/**
 * The walkthrough's contents: every chapter and its parts, with no limit. Plain links
 * to the headings, so it works before the script loads.
 *
 * Wide screens: a column beside the text that stays in view, scrolls on its own when
 * long, and marks the chapter being read. Narrow screens: a "Contents" bar that stays
 * at the top and opens the same list (a native <details>). Only one of the two shows
 * at a time (the other is display: none, so it is out of the accessibility tree too).
 */
export function TableOfContents({ entries, label }: { entries: TocEntry[]; label: string }) {
  const current = useCurrentSection(entries);
  const column = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDetailsElement>(null);

  // Keeps the marked chapter in view inside the column, without scrolling the page.
  useEffect(() => {
    const box = column.current;
    const link = current ? box?.querySelector<HTMLElement>(`[data-section="${current}"]`) : null;
    if (!box || !link) return;
    const top = link.offsetTop;
    if (top < box.scrollTop || top + link.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = Math.max(0, top - box.clientHeight / 3);
    }
  }, [current]);

  return (
    <div className={styles.tocCell}>
      <nav className={styles.tocColumn} aria-labelledby="contents">
        <h2 id="contents" className={styles.tocTitle}>
          {label}
        </h2>
        <div ref={column} className={styles.tocScroll}>
          <Entries entries={entries} current={current} />
        </div>
      </nav>
      <details ref={bar} className={styles.tocBar}>
        <summary className={styles.tocSummary}>{label}</summary>
        <nav aria-label={label} className={styles.tocScroll}>
          {/* A chosen section closes the list, so the text shows. */}
          <Entries entries={entries} current={current} onPick={() => bar.current?.removeAttribute("open")} />
        </nav>
      </details>
    </div>
  );
}

function Entries({ entries, current, onPick }: { entries: TocEntry[]; current: string | null; onPick?: () => void }) {
  const chapterOf = (id: string | null) => entries.find((e) => e.id === id || e.children.some((c) => c.id === id))?.id;
  const open = chapterOf(current);
  const link = (id: string, title: string) => (
    <a href={`#${id}`} data-section={id} aria-current={id === current ? "location" : undefined} onClick={onPick}>
      {title}
    </a>
  );

  return (
    <ol className={styles.tocList}>
      {entries.map((entry) => (
        <li key={entry.id} data-reading={entry.id === open ? "" : undefined}>
          {link(entry.id, entry.title)}
          {entry.children.length > 0 && (
            <ol className={styles.tocParts}>
              {entry.children.map((child) => (
                <li key={child.id}>{link(child.id, child.title)}</li>
              ))}
            </ol>
          )}
        </li>
      ))}
    </ol>
  );
}

/** The heading the reader has scrolled past last (or none, above the first one). */
const READING_LINE = 120;

function useCurrentSection(entries: TocEntry[]): string | null {
  const [current, setCurrent] = useState<string | null>(null);
  const ids = entries.flatMap((e) => [e.id, ...e.children.map((c) => c.id)]).join(" ");

  useEffect(() => {
    const headings = ids
      .split(" ")
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    let frame = 0;

    const update = () => {
      frame = 0;
      let found: string | null = null;
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top > READING_LINE) break;
        found = heading.id;
      }
      setCurrent(found);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ids]);

  return current;
}
