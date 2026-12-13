import styles from "./Thinking.module.css";

/**
 * What the site shows while something loads: the thinking raven, centred, and
 * "Thinking..." below it, its dots appearing one by one. The art comes in white for
 * the dark theme and black for the light one; only the one shown is downloaded. The dots are left out of
 * what screen readers hear; readers who ask for less motion see all three, still.
 */
export function Thinking({ label }: { label: string }) {
  return (
    <div className={styles.thinking} role="status">
      {/* eslint-disable-next-line @next/next/no-img-element -- a small static file, already optimised */}
      <img className={`${styles.art} ${styles.onDark}`} src="/thinking-white.webp" alt="" width={400} height={330} loading="lazy" />
      {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
      <img className={`${styles.art} ${styles.onLight}`} src="/thinking-black.webp" alt="" width={400} height={330} loading="lazy" />
      <p className={styles.label}>
        {label}
        <span className={styles.dots} aria-hidden="true">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </p>
    </div>
  );
}
