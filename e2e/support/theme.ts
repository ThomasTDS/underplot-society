// The themes' page backgrounds, read from the site's own design tokens, so a new
// palette changes the tests with it.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const tokens = readFileSync(join(__dirname, "..", "..", "frontend", "src", "styles", "tokens.css"), "utf8");

function background(selector: string): string {
  const start = tokens.indexOf(`${selector} {`);
  const block = tokens.slice(start, tokens.indexOf("}", start));
  const hex = /--color-bg:\s*#([0-9a-f]{6})/i.exec(block)?.[1];
  if (start < 0 || !hex) throw new Error(`--color-bg not found in ${selector} of tokens.css`);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

/** The page background of each theme, as getComputedStyle reports it. */
export const BACKGROUND = {
  dark: background(":root"),
  light: background(':root[data-theme="light"]'),
} as const;

export type Theme = keyof typeof BACKGROUND;
