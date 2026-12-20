// The content the tests rely on: the sample articles and probes that global-setup.ts
// seeds in the local stack, and the institutional pages' texts from the site itself.
import { pages as en } from "../../frontend/src/content/pages/en";
import { pages as es } from "../../frontend/src/content/pages/es";
import { pages as ptBr } from "../../frontend/src/content/pages/pt-br";
import { locales, type Locale } from "./locales";

/** SampleContentSeeder: an article in every language, and an area with one article. */
export const samples = {
  en: { slug: "sample-reading-the-fine-print", title: "Sample: reading the fine print of the tools we use", area: "Culture", areaSlug: "culture", areaTitle: "Sample: stories beneath the surface", fact: { label: "Topic", value: "Terms of service" } },
  "pt-br": { slug: "exemplo-lendo-as-letras-miudas", title: "Exemplo: lendo as letras miúdas das ferramentas que usamos", area: "Cultura", areaSlug: "cultura", areaTitle: "Exemplo: histórias sob a superfície", fact: { label: "Tema", value: "Termos de uso" } },
  es: { slug: "ejemplo-leyendo-la-letra-pequena", title: "Ejemplo: leyendo la letra pequeña de las herramientas que usamos", area: "Cultura", areaSlug: "cultura", areaTitle: "Ejemplo: historias bajo la superficie", fact: { label: "Tema", value: "Términos de uso" } },
} as const satisfies Record<Locale, unknown>;

/** SampleContentSeeder: a walkthrough in every language. */
export const walkthroughSamples = {
  en: { slug: "sample-a-first-walkthrough", title: "Sample: a first walkthrough" },
  "pt-br": { slug: "exemplo-um-primeiro-guia", title: "Exemplo: um primeiro guia" },
  es: { slug: "ejemplo-una-primera-guia", title: "Ejemplo: una primera guía" },
} as const satisfies Record<Locale, unknown>;

/** SampleContentSeeder: a review of each category in every language. */
export const reviewSamples = {
  en: { games: ["sample-a-game-review", "Sample: a game review"], cardgame: ["sample-a-card-game-review", "Sample: a card game review"], rpg: ["sample-an-rpg-review", "Sample: an RPG review"] },
  "pt-br": { games: ["exemplo-uma-review-de-jogo", "Exemplo: uma review de jogo"], cardgame: ["exemplo-uma-review-de-cardgame", "Exemplo: uma review de cardgame"], rpg: ["exemplo-uma-review-de-rpg", "Exemplo: uma review de RPG"] },
  es: { games: ["ejemplo-una-resena-de-juego", "Ejemplo: una reseña de juego"], cardgame: ["ejemplo-una-resena-de-juego-de-cartas", "Ejemplo: una reseña de juego de cartas"], rpg: ["ejemplo-una-resena-de-rpg", "Ejemplo: una reseña de RPG"] },
} as const satisfies Record<Locale, Record<"games" | "cardgame" | "rpg", readonly [string, string]>>;

/** XssProbeSeeder: an article made of script attempts, the same slug in every language. */
export const XSS_PROBE = "xss-probe";

/** PartialTranslationSeeder: published in English and Portuguese only. */
export const partialProbe = { en: "partial-probe", "pt-br": "sonda-parcial" } as const;

/** A slug no article has. */
export const MISSING_ARTICLE = "no-such-article";

/** The institutional pages, as the site renders them. */
export const institutional = { en, "pt-br": ptBr, es } as const;
export const institutionalKeys = ["about", "privacy", "accessibility"] as const;
export type InstitutionalKey = (typeof institutionalKeys)[number];

/** Every main page of the site, by language: for checks that run on all of them. */
export function mainPages(options: { fallback?: boolean } = {}) {
  return locales.flatMap((locale) => [
    { name: `home (${locale})`, path: `/${locale}` },
    { name: `article list (${locale})`, path: `/${locale}/articles` },
    { name: `filtered list (${locale})`, path: `/${locale}/articles?area=${samples[locale].areaSlug}` },
    ...(options.fallback ? [{ name: `language fallback (${locale})`, path: `/${locale}/articles?unavailable=article` }] : []),
    { name: `article (${locale})`, path: `/${locale}/articles/${samples[locale].slug}` },
    { name: `article not found (${locale})`, path: `/${locale}/articles/${MISSING_ARTICLE}` },
    { name: `walkthrough list (${locale})`, path: `/${locale}/walkthroughs` },
    { name: `walkthrough (${locale})`, path: `/${locale}/walkthroughs/${walkthroughSamples[locale].slug}` },
    { name: `reviews (${locale})`, path: `/${locale}/reviews` },
    { name: `review list (${locale})`, path: `/${locale}/reviews/games` },
    { name: `review (${locale})`, path: `/${locale}/reviews/cardgame/${reviewSamples[locale].cardgame[0]}` },
    ...institutionalKeys.map((key) => ({ name: `${key} (${locale})`, path: `/${locale}/${key}` })),
  ]);
}
