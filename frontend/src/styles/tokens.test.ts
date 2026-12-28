import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

/**
 * Item 7.1: every text and component pairing meets WCAG 2.2 AA in both themes.
 * Reads tokens.css itself, so the file the site ships is the file that is checked.
 */

// Tests run from the frontend directory (npm test).
const SRC = join(process.cwd(), "src");
const css = readFileSync(join(SRC, "styles", "tokens.css"), "utf8");

function block(selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`No block for ${selector}`);
  return Object.fromEntries(
    [...match[1].matchAll(/--(color-[\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(([, name, value]) => [name, value.toLowerCase()]),
  );
}

/** The paper textures' blend and strength (articles.module.css: public/paper.webp, and public/walkthrough-paper.webp for walkthroughs and reviews). */
function paper(selector: string): { blend: string; opacity: number } {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const body = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`))![1];
  return {
    blend: body.match(/--paper-blend:\s*([\w-]+)/)![1],
    opacity: Number(body.match(/--paper-opacity:\s*([\d.]+)/)![1]),
  };
}

const dark = block(":root");
const light = { ...dark, ...block(':root[data-theme="light"]') };
const themes = { dark, light };
const papers = { dark: paper(":root"), light: paper(':root[data-theme="light"]') };
/** The header's texture (SiteHeader.module.css: public/header-paper.webp, soft-light, the same in both themes). */
const headerTexture = Number(css.match(/--header-texture-opacity:\s*([\d.]+)/)![1]);

/** WCAG 2.x relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * A colour under one grain of the grey texture (0 black, 1 white), blended as the
 * browser does (CSS compositing: multiply or soft-light), at the texture's opacity.
 */
function textured(hex: string, grain: number, blend: string, opacity: number): string {
  const channel = (i: number) => {
    const b = parseInt(hex.slice(i, i + 2), 16) / 255;
    let mixed: number;
    if (blend === "multiply") mixed = b * grain;
    else if (blend === "soft-light") {
      const d = b <= 0.25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b);
      mixed = grain <= 0.5 ? b - (1 - 2 * grain) * b * (1 - b) : b + (2 * grain - 1) * (d - b);
    } else throw new Error(`No formula for ${blend}`);
    const out = b * (1 - opacity) + mixed * opacity;
    return Math.round(out * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const SURFACES = ["color-bg", "color-surface", "color-raised"];
const TEXT = 4.5; // normal text
const NON_TEXT = 3; // component edges, focus indicator, status markers

/** [foreground, minimum ratio], checked against every surface. */
const ON_SURFACES: [string, number][] = [
  ["color-text", TEXT],
  ["color-text-muted", TEXT],
  ["color-link", TEXT],
  ["color-accent", TEXT],
  ["color-success", TEXT],
  ["color-danger", TEXT],
  ["color-border", NON_TEXT],
  ["color-focus", NON_TEXT],
];

for (const [name, theme] of Object.entries(themes)) describe(`${name} theme`, () => {
  it.each(ON_SURFACES.flatMap(([fg, min]) => SURFACES.map((bg) => [fg, bg, min] as const)))(
    "%s on %s reaches %s:1",
    (fg, bg, min) => {
      expect(contrast(theme[fg], theme[bg])).toBeGreaterThanOrEqual(min);
    },
  );

  // The same in both themes today, but a theme may change them.
  it.each([
    ["color-header-text", "color-header", TEXT],
    ["color-header-text", "color-header-hover", TEXT],
    ["color-header-muted", "color-header", TEXT],
    ["color-header-border", "color-header", NON_TEXT],
    ["color-stamp", "color-header", NON_TEXT],
    ["color-stamp", "color-header-hover", NON_TEXT],
    ["color-stamp-text", "color-stamp", TEXT],
    ["color-guide-stamp-text", "color-guide-stamp", TEXT],
    ["color-review-stamp-text", "color-review-stamp", TEXT],
    ["color-note-text", "color-note", TEXT],
    ["color-note-button", "color-note", NON_TEXT],
    ["color-note-button-text", "color-note-button", TEXT],
  ] as const)("%s on %s reaches %s:1", (fg, bg, min) => {
    expect(contrast(theme[fg], theme[bg])).toBeGreaterThanOrEqual(min);
  });

  // The texture under the header's text: its darkest and lightest grains. (Buttons'
  // hover fill covers it, so color-header-hover is checked plain above.)
  it.each([
    ["color-header-text", TEXT],
    ["color-header-muted", TEXT],
    ["color-header-border", NON_TEXT],
    ["color-stamp", NON_TEXT],
  ] as const)("header: %s still reaches %s:1 over the texture", (fg, min) => {
    for (const grain of [0, 1]) {
      expect(contrast(theme[fg], textured(theme["color-header"], grain, "soft-light", headerTexture)), `grain ${grain}`).toBeGreaterThanOrEqual(min);
    }
  });

  it.each([
    ["color-card-text", "color-card", TEXT],
    ["color-card-muted", "color-card", TEXT],
    ["color-card-label", "color-card", TEXT],
    ["color-cover-text", "color-cover", TEXT],
    ["color-upcoming-text", "color-upcoming", TEXT],
    ["color-upcoming-muted", "color-upcoming", TEXT],
    // No check of the card's edge against the page: a card is a sheet of paper marked
    // by its shadow, not a control. What a reader acts on is its title, a text link
    // held to 4.5:1 above.
  ] as const)("card: %s on %s reaches %s:1", (fg, bg, min) => {
    expect(contrast(theme[fg], theme[bg])).toBeGreaterThanOrEqual(min);
  });

  // The texture under the cards' text shifts their colour a little, by its darkest
  // and lightest grains: the text must still pass on both. (axe cannot measure text
  // over an image, so this is where it is checked; axe.spec.ts hides the texture.)
  it.each([
    ["color-card-text", "color-card"],
    ["color-card-muted", "color-card"],
    ["color-card-label", "color-card"],
    ["color-upcoming-text", "color-upcoming"],
    ["color-upcoming-muted", "color-upcoming"],
  ] as const)("card: %s on %s still reaches 4.5:1 over the paper texture", (fg, bg) => {
    const { blend, opacity } = papers[name as keyof typeof papers];
    for (const grain of [0, 1]) {
      expect(contrast(theme[fg], textured(theme[bg], grain, blend, opacity)), `grain ${grain}`).toBeGreaterThanOrEqual(TEXT);
    }
  });

  it("the gold stamp stands out from the card by its fill or its dark edge (3:1)", () => {
    const edge = Math.max(
      contrast(theme["color-stamp"], theme["color-card"]),
      contrast(theme["color-stamp-text"], theme["color-card"]),
    );
    expect(edge).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it("the walkthroughs' red stamp stands out from the card by its fill or its dark edge (3:1)", () => {
    const edge = Math.max(
      contrast(theme["color-guide-stamp"], theme["color-card"]),
      contrast(theme["color-guide-stamp-text"], theme["color-card"]),
    );
    expect(edge).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it("the back-to-top button stands out from the page by its fill or its edge (3:1)", () => {
    const edge = Math.max(
      contrast(theme["color-header"], theme["color-bg"]),
      contrast(theme["color-header-border"], theme["color-bg"]),
    );
    expect(edge).toBeGreaterThanOrEqual(NON_TEXT);
  });

  it("button text on the button reaches 4.5:1", () => {
    expect(contrast(theme["color-button-text"], theme["color-button"])).toBeGreaterThanOrEqual(TEXT);
  });

  it("the button stands out from the page by 3:1", () => {
    expect(contrast(theme["color-button"], theme["color-bg"])).toBeGreaterThanOrEqual(NON_TEXT);
  });
});

/**
 * The illustrations behind the pages (public/backdrop-*.webp, as tokens.css names them): their plain parts must
 * be the page colour, and the page's text must stay readable over their darkest (light
 * theme) or lightest (dark theme) pixel. axe cannot measure text over an image, so this
 * is where it is checked.
 */
describe("the illustrated background", () => {
  const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;

  const read = new Map<string, ReturnType<typeof scan>>();
  const pixels = (name: string) => read.get(name) ?? read.set(name, scan(name)).get(name)!;

  async function scan(name: string) {
    // The file each theme names in tokens.css, so a renamed image is still the one checked.
    const selector = name === "dark" ? ":root" : ':root[data-theme="light"]';
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const body = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`))![1];
    const file = body.match(/--backdrop:\s*url\("\/([^"]+)"\)/)![1];
    const { data, info } = await sharp(join(process.cwd(), "public", file)).raw().toBuffer({ resolveWithObject: true });
    const counts = new Map<string, number>();
    let extreme = { hex: "", luminance: name === "dark" ? -1 : 2 };
    for (let i = 0; i < data.length; i += info.channels) {
      const color = hex(data[i], data[i + 1], data[i + 2]);
      counts.set(color, (counts.get(color) ?? 0) + 1);
      const l = luminance(color);
      if (name === "dark" ? l > extreme.luminance : l < extreme.luminance) extreme = { hex: color, luminance: l };
    }
    const plain = [...counts].sort((a, b) => b[1] - a[1])[0][0];
    return { plain, extreme: extreme.hex };
  }

  for (const [name, theme] of Object.entries(themes)) {
    // Lossy WebP cannot hold every colour exactly (#f5f3f7 comes back as #f6f3f9), so
    // the plain parts may be up to 2 levels off per channel: far below what the eye
    // sees, where the page colour meets the picture.
    it(`${name}: its plain parts are the page colour`, async () => {
      const channels = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
      const { plain } = await pixels(name);
      const page = channels(theme["color-bg"]);
      channels(plain).forEach((value, i) => expect(Math.abs(value - page[i]), `${plain} vs ${theme["color-bg"]}`).toBeLessThanOrEqual(2));
    });

    it.each([
      ["color-text", TEXT],
      ["color-text-muted", TEXT],
      ["color-link", TEXT],
      ["color-focus", NON_TEXT],
    ] as const)(`${name}: %s stays readable over every pixel (%s:1)`, async (fg, min) => {
      const { extreme } = await pixels(name);
      expect(contrast(theme[fg], extreme), extreme).toBeGreaterThanOrEqual(min);
    });
  }
});

describe("token sets", () => {
  it("the light theme redefines every color the dark theme defines", () => {
    expect(Object.keys(block(':root[data-theme="light"]')).sort()).toEqual(Object.keys(dark).sort());
  });

  it("a light system gets exactly the light theme", () => {
    const media = css.match(
      /@media \(prefers-color-scheme: light\)\s*\{\s*:root:not\(\[data-theme="dark"\]\)\s*\{([^}]*)\}\s*\}/,
    );
    const lightBlock = css.match(/(?:^|\n):root\[data-theme="light"\]\s*\{([^}]*)\}/);
    const declarations = (body: string) =>
      body
        .split(";")
        .map((d) => d.replace(/\s+/g, " ").trim())
        .filter(Boolean);

    expect(media, "missing the prefers-color-scheme: light block").not.toBeNull();
    expect(declarations(media![1])).toEqual(declarations(lightBlock![1]));
  });

  it("the contrast function matches known WCAG values", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });
});

describe("components use tokens", () => {
  const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter(
    (file) => file.endsWith(".css") && !file.endsWith("tokens.css"),
  );

  it("finds the stylesheets", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)("%s has no literal colors", (file) => {
    expect(readFileSync(join(SRC, file), "utf8")).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });
});
