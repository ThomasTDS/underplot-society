/**
 * Placeholder drawings for the article and walkthrough filters, in the spirit of the
 * review kinds' (ReviewIcon): one filled shape each, in the colour of the text beside
 * it. The author will draw the final ones. Areas and platforms are named in the panel,
 * so each is matched by its slug, with a plain drawing for any other.
 */
type Icon = { viewBox: string; width: number; height: number; path: string };

const AREA_ICONS: { match: RegExp; icon: Icon }[] = [
  {
    // A chip.
    match: /tecnolog|technolog/,
    icon: {
      viewBox: "0 0 24 24",
      width: 20,
      height: 20,
      path: "M5 5h14v14H5zM9 9v6h6V9zM8 1h2v3H8zM14 1h2v3h-2zM8 20h2v3H8zM14 20h2v3h-2zM1 8h3v2H1zM1 14h3v2H1zM20 8h3v2h-3zM20 14h3v2h-3z",
    },
  },
  {
    // The review kind's controller, the author's drawing.
    match: /video-?games?/,
    icon: {
      viewBox: "123 147 604 250",
      width: 31,
      height: 13,
      path: "M248 147H602a125 125 0 1 1-92 208H341A125 125 0 1 1 248 147zM165 272a83 83 0 1 0 166 0a83 83 0 1 0-166 0zM228 209h41v42h42v42h-42v41h-41v-41h-42v-42h42zM352 310 416 268 426 286 362 328zM435 310 499 268 510 286 445 328zM550 261a21 21 0 1 0 42 0a21 21 0 1 0-42 0zM613 241a21 21 0 1 0 42 0a21 21 0 1 0-42 0zM571 324a21 21 0 1 0 42 0a21 21 0 1 0-42 0zM634 303a21 21 0 1 0 42 0a21 21 0 1 0-42 0z",
    },
  },
  {
    // An open book.
    match: /cultur/,
    icon: { viewBox: "0 0 26 20", width: 24, height: 18, path: "M1 2c4-1.5 8-1.5 11 1v16c-3-2.5-7-2.5-11-1zM14 3c3-2.5 7-2.5 11-1v16c-4-1-8-1-11 1z" },
  },
];

// A written page.
const AREA_DEFAULT: Icon = { viewBox: "0 0 18 22", width: 16, height: 20, path: "M2 1h10l5 5v15H2zM5 10h9v1.6H5zM5 14h9v1.6H5zM5 18h6v1.6H5z" };

const HANDHELD: Icon = {
  viewBox: "0 0 34 14",
  width: 30,
  height: 12,
  path: "M6 0h22a6 6 0 0 1 0 14H6A6 6 0 0 1 6 0zM10 2.5v9h14v-9zM4.2 4.5h1.6v1.7h1.7v1.6H5.8v1.7H4.2V7.8H2.5V6.2h1.7zM28.1 5a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0zM30.1 7a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0zM26.1 7a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0zM28.1 9a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0z",
};

const FLAT_PAD: Icon = {
  viewBox: "0 0 32 14",
  width: 30,
  height: 13,
  path: "M7 0h18a7 7 0 0 1 0 14H7A7 7 0 0 1 7 0zM5.8 3h2.4v2.8H11v2.4H8.2V11H5.8V8.2H3V5.8h2.8zM23.7 4.2a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0zM26.7 7a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0zM20.7 7a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0zM23.7 9.8a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0z",
};

const TWIN_STICKS: Icon = {
  viewBox: "0 0 32 20",
  width: 29,
  height: 18,
  path: "M8 1h16c4 0 6 3 7 7l1 8c.3 2.5-2.5 4-4.5 2.5L23 14H9l-4.5 4.5C2.5 20-.3 18.5 0 16l1-8C2 4 4 1 8 1zM6.2 3.8h1.6v1.9h1.9v1.6H7.8v1.9H6.2V7.3H4.3V5.7h1.9zM24 4.5a1 1 0 1 0 2 0a1 1 0 1 0-2 0zM26 6.5a1 1 0 1 0 2 0a1 1 0 1 0-2 0zM22 6.5a1 1 0 1 0 2 0a1 1 0 1 0-2 0zM24 8.5a1 1 0 1 0 2 0a1 1 0 1 0-2 0zM9.3 11a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0zM18.3 11a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0z",
};

// An arcade stick, for any other platform.
const STICK: Icon = { viewBox: "0 0 22 22", width: 20, height: 20, path: "M7 5a4 4 0 1 0 8 0a4 4 0 1 0-8 0zM10 9h2v6h-2zM2 15h18l1.5 6h-21z" };

/** A kind of controller for each kind of machine, never a brand's own. */
const PLATFORM_ICONS: { match: RegExp; icon: Icon }[] = [
  { match: /portable|vita|game-?boy|(^|-)ds($|-)|3ds|handheld|game-gear|lynx|neo-geo-pocket/, icon: HANDHELD },
  { match: /playstation|xbox|gamecube|dreamcast|nintendo-64|wii|switch/, icon: TWIN_STICKS },
  { match: /nintendo|snes|(^|-)nes($|-)|famicom|mega-drive|genesis|master-system|saturn|turbografx|pc-engine/, icon: FLAT_PAD },
];

function Svg({ icon }: { icon: Icon }) {
  return (
    <svg viewBox={icon.viewBox} width={icon.width} height={icon.height} fill="currentColor" fillRule="evenodd" aria-hidden="true" focusable="false">
      <path d={icon.path} />
    </svg>
  );
}

/** Decorative: the area's name is always beside it. */
export function AreaIcon({ slug }: { slug: string }) {
  return <Svg icon={AREA_ICONS.find((a) => a.match.test(slug))?.icon ?? AREA_DEFAULT} />;
}

/** Decorative: the platform's name is always beside it. */
export function PlatformIcon({ slug }: { slug: string }) {
  return <Svg icon={PLATFORM_ICONS.find((p) => p.match.test(slug))?.icon ?? STICK} />;
}
