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

/** A title written letter by letter the first time a reader opens the page (see typed.ts). */
export function Typed({ as = "span", href, text, order = 0, speed = 32, scope = "page", className, id, lang }: Props) {
  // How many letters show; null when the whole text is shown as usual.
  const [shown, setShown] = useState<number | null>(null);
  const [blink, setBlink] = useState(false);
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
        },
      },
      pathname,
    );
  }, [order, scope, speed, text]);

  const typing = shown !== null;
  // The letters still to come are only transparent: the whole text stays in place, in
  // the element's name and for screen readers.
  const content = typing ? (
    <>
      {text.slice(0, shown)}
      <span className={blink ? `${styles.cursor} ${styles.blink}` : styles.cursor} aria-hidden="true" />
      <span className={styles.rest}>{text.slice(shown)}</span>
    </>
  ) : (
    text
  );
  const props = { className, id, lang, "data-typed": scope, "data-typing": typing ? "" : undefined };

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
