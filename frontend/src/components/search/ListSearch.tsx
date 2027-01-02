import Link from "next/link";
import type { Messages } from "@/i18n/dictionaries";
import { SEARCH_MAX, SEARCH_MIN } from "@/lib/search";
import styles from "./search.module.css";

/**
 * A plain form, so the search works without JavaScript: it sends ?q= to the list as it
 * is filtered now (the filters go along as hidden fields). Beside it, once a search or a
 * filter is on, a link back to the whole list.
 */
export function ListSearch({
  action,
  q,
  clearHref,
  labels,
}: {
  /** The list as filtered now, e.g. /pt-br/articles?area=videogames. */
  action: string;
  q: string | undefined;
  /** The whole list; left out when nothing is on. */
  clearHref?: string;
  labels: Messages["search"];
}) {
  const [path, query = ""] = action.split("?", 2);
  const hidden = [...new URLSearchParams(query)].filter(([name]) => name !== "q" && name !== "page");

  return (
    <div className={styles.bar}>
      <form role="search" method="get" action={path} className={styles.form}>
        {hidden.map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <label className="visually-hidden" htmlFor="list-search">
          {labels.label}
        </label>
        <input
          id="list-search"
          className={styles.input}
          type="search"
          name="q"
          defaultValue={q}
          placeholder={labels.placeholder}
          minLength={SEARCH_MIN}
          maxLength={SEARCH_MAX}
          autoComplete="off"
        />
        <button type="submit" className={styles.submit}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
            <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <path d="M15.5 15.5 21 21" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" />
          </svg>
          <span>{labels.submit}</span>
        </button>
      </form>
      {clearHref && (
        <Link href={clearHref} className={styles.clear}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
            <path d="M5 5 19 19M19 5 5 19" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" />
          </svg>
          <span>{labels.clear}</span>
        </Link>
      )}
    </div>
  );
}
