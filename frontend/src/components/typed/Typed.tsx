"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { enqueue, pause, shouldType } from "./typewriter";
import styles from "./Typed.module.css";

type Props = {
  as?: "span" | "p" | "h1" | "h2";
  /** Makes it a link (the header's site name). */
  href?: string;
  text: string;
  /** Position in the page's sequence: lower types first. */
  order?: number;
  /** Milliseconds per letter, before the cap that keeps any title under about 1.3 s. */
  speed?: number;
  /** "home": typed only on the home page (the header's name and motto). */
  scope?: "page" | "home";
  className?: string;
  id?: string;
  lang?: string;
};

/** A title written letter by letter the first time a reader opens the page (see typewriter.ts). */
export function Typed({ as = "span", href, text, order = 0, speed = 32, scope = "page", className, id, lang }: Props) {
  // How many letters show; null when the whole text is shown as usual.
  const [shown, setShown] = useState<number | null>(null);
  const [blink, setBlink] = useState(false);
  // Once typed, a title stays shown while the others still wait for their turn.
  const [done, setDone] = useState(false);
  const started = useRef(false);

  // Before paint: on a client-side navigation the head script has not run, so the same
  // class goes on <html> here, and the full title never flashes first.
  useLayoutEffect(() => {
    if (started.current) return;
    started.current = true;
    if (scope === "home" && !document.querySelector("[data-home]")) return;
    const { pathname } = location;
    if (!shouldType(pathname)) return;

    document.documentElement.classList.add("typing");
    const step = Math.min(speed, 1300 / text.length);
    enqueue(
      {
        order,
        run: async (skip) => {
          setShown(0);
          for (let i = 1; i <= text.length && !skip(); i++) {
            setShown(i);
            await pause(step * (0.6 + Math.random() * 0.8) * (text[i - 1] === " " ? 1.8 : 1), skip);
          }
          setBlink(true);
          await pause(170, skip);
          setShown(null);
          setDone(true);
        },
      },
      pathname,
    );
  }, [order, scope, speed, text]);

  const typing = shown !== null;
  // Two layers in one grid cell, so both break their lines alike. The whole text never
  // moves: it is the element's name and what screen readers get, and it is only
  // transparent while typing. Over it, hidden from screen readers, the letters typed so
  // far, then the rest hidden by visibility: an unpainted letter that moves is not a
  // layout shift, while a transparent one is.
  const content = (
    <span className={styles.stack}>
      <span className={typing ? styles.waiting : undefined}>{text}</span>
      {typing && (
        <span aria-hidden="true">
          {text.slice(0, shown)}
          <span className={blink ? `${styles.cursor} ${styles.blink}` : styles.cursor} />
          <span className={styles.later}>{text.slice(shown)}</span>
        </span>
      )}
    </span>
  );
  const props = { className, id, lang, "data-typed": scope, "data-typing": typing ? "" : undefined, "data-typed-done": done ? "" : undefined };

  if (href !== undefined) {
    return (
      <Link href={href} {...props}>
        {content}
      </Link>
    );
  }
  const Tag = as;
  return <Tag {...props}>{content}</Tag>;
}
