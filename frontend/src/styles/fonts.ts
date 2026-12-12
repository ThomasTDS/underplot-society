import localFont from "next/font/local";

// Self-hosted from the Fontsource packages (OFL-1.1): no request to Google or any
// other third party, so no visitor data leaves the site. The Latin subset covers
// English, Portuguese and Spanish. next/font also adds a metrics-matched fallback,
// so text does not jump when the font arrives.

/** Titles. */
export const fraunces = localFont({
  src: "../../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  variable: "--font-fraunces",
});

/**
 * Italic titles (the motto), as a family of its own so it is not preloaded: on a slow
 * phone its 45 KB would hold back the logo, the largest thing on the first screen.
 * Used through --font-display-italic.
 */
export const frauncesItalic = localFont({
  src: "../../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-italic.woff2",
  weight: "100 900",
  style: "italic",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
  variable: "--font-fraunces-italic",
});

/** Running text. */
export const alegreyaSans = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-400-italic.woff2",
      weight: "400",
      style: "italic",
    },
    {
      path: "../../node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  display: "swap",
  variable: "--font-alegreya-sans",
});

/** Classes that define the font variables; put them on <html>. */
export const fontVariables = `${fraunces.variable} ${frauncesItalic.variable} ${alegreyaSans.variable}`;
