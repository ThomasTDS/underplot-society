import type { StaticImageData } from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { REVIEW_CATEGORIES, type ReviewCategory } from "@/lib/content-api";
import type { ReviewLabels } from "./ReviewCard";
import styles from "./reviews.module.css";

/**
 * Art for each band, cut out on a transparent background; it may stand out of the
 * band. A category without art shows its text across the whole band.
 */
const ART: Partial<Record<ReviewCategory, StaticImageData>> = {};

/**
 * The reviews page: one band per category, each a link to that category's reviews,
 * with its art alternating left and right.
 */
export function ReviewSections({ lang, labels }: { lang: Locale; labels: ReviewLabels }) {
  return (
    <ul className={styles.bands}>
      {REVIEW_CATEGORIES.map((category) => {
        const art = ART[category];
        const { title, text } = labels.categories[category];
        return (
          <li key={category}>
            <Link href={`/${lang}/reviews/${category}`} className={styles.band} data-art={art ? "" : undefined}>
              {art && (
                // eslint-disable-next-line @next/next/no-img-element -- already sized; decorative
                <img src={art.src} width={art.width} height={art.height} alt="" className={styles.art} />
              )}
              <span className={styles.text}>
                <span className={styles.title}>{title}</span>
                <span className={styles.description}>{text}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
