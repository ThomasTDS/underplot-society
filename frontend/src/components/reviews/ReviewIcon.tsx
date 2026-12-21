import type { ReviewCategory } from "@/lib/content-api";

/** The author's drawings, traced: one shape each, in the colour of the text beside it. */
const icons: Record<ReviewCategory, { viewBox: string; width: number; height: number; path: string }> = {
  videogames: {
    viewBox: "123 147 604 250",
    width: 31,
    height: 13,
    path: "M248 147H602a125 125 0 1 1-92 208H341A125 125 0 1 1 248 147zM165 272a83 83 0 1 0 166 0a83 83 0 1 0-166 0zM228 209h41v42h42v42h-42v41h-41v-41h-42v-42h42zM352 310 416 268 426 286 362 328zM435 310 499 268 510 286 445 328zM550 261a21 21 0 1 0 42 0a21 21 0 1 0-42 0zM613 241a21 21 0 1 0 42 0a21 21 0 1 0-42 0zM571 324a21 21 0 1 0 42 0a21 21 0 1 0-42 0zM634 303a21 21 0 1 0 42 0a21 21 0 1 0-42 0z",
  },
  "card-games": {
    viewBox: "0 0 26.29 22",
    width: 25,
    height: 21,
    path: "M5.22 15.84 8.91 1.16 9.52 0.33 10.18 0 11.28 0 12.71 0.33 12.98 0.49 12.98 0.71 6.05 14.46 5.72 15.46 5.72 16 6.05 16.89 6.76 17.6 8.47 18.43 7.54 18.37 5.88 17.82 5.28 17.21zM6.66 15.18 13.64 1.04 14.57 0.22 15.56 0.11 16.66 0.55 24.7 4.62 25.46 5.06 26.18 5.88 26.29 6.33 26.18 7.42 20.02 19.3 19.47 20.62 19.14 21.18 18.21 21.89 17.88 22 16.89 21.89 7.42 17.05 6.82 16.55 6.6 16.11zM4.01 15.29 4.4 2.25 4.73 1.59 5.55 0.99 8.09 0.88 8.14 1.38 4.51 15.35 4.4 17 4.73 17.77 5.45 18.48 7.21 19.14 9.68 19.75 9.07 19.8 7.32 19.47 5.33 19.36 4.57 19.03 4.18 18.64 3.96 18.09zM0.06 3.74 0.22 3.35 0.82 2.75 1.26 2.53 3.25 2.09 3.74 2.15 3.52 3.9 3.3 15.02 3.19 15.12 3.19 18.21 3.63 19.2 4.34 19.8 4.9 20.02 9.85 20.57 9.85 20.68 8.74 20.68 8.63 20.79 4.34 20.68 3.58 20.35 3.08 19.86 2.64 18.86 0.44 6.76 0.22 6.21 0 5z",
  },
  // A d20 without its numbers, which would not be legible at this size.
  "tabletop-rpg": {
    viewBox: "0 0 19.53 22",
    width: 20,
    height: 22,
    path: "M9.73 4.85 15.12 14.05 4.41 14.05zM10.17 0.25 18.4 4.88 10.17 3.57zM1.12 4.88 9.27 0.26 9.27 3.57zM0.63 5.88 8.86 4.55 3.7 13.48zM10.59 4.55 18.9 5.88 15.83 13.48zM19.53 6.72 19.53 15.81 16.48 14.29zM0 6.72 3.05 14.29 0 15.81zM0.46 16.59 3.5 15.07 8.62 21.35zM4.57 14.95 14.95 14.95 9.73 21.29zM16.02 15.06 19.06 16.58 10.84 21.35z",
  },
};

/** Decorative: the kind's name is always beside it. */
export function ReviewIcon({ category }: { category: ReviewCategory }) {
  const { viewBox, width, height, path } = icons[category];
  return (
    <svg viewBox={viewBox} width={width} height={height} fill="currentColor" fillRule="evenodd" aria-hidden="true" focusable="false">
      <path d={path} />
    </svg>
  );
}
