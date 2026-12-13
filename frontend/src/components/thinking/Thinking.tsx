import styles from "./Thinking.module.css";

/**
 * What the site shows while something loads: the thinking raptor, centred, and
 * "Thinking..." below it, its dots appearing one by one. The dots are left out of
 * what screen readers hear; readers who ask for less motion see all three, still.
 */
export function Thinking({ label }: { label: string }) {
  return (
    <div className={styles.thinking} role="status">
      {/* eslint-disable-next-line @next/next/no-img-element -- a small static file, already optimised */}
      <img className={styles.art} src="/thinking.webp" alt="" width={300} height={300} decoding="async" />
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
