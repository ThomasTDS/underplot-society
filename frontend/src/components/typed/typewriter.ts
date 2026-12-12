/**
 * The typewriter effect on titles, the first time a reader opens a page.
 *
 * - Each page is typed once: its address without the language is saved in
 *   localStorage ("typed:/articles/some-slug"; the home page is "typed:/").
 * - A click or a key finishes it at once. Readers who ask for reduced motion, and
 *   browsers that block storage, never see it.
 * - The text that is still to come keeps its place (it is only invisible), so nothing
 *   moves, and screen readers get the whole title from the start.
 */

export const TYPED_PREFIX = "typed:";

/** The key for a page: its address without the language prefix. */
export function pageKey(pathname: string): string {
  return TYPED_PREFIX + (pathname.replace(/^\/[^/]+/, "").replace(/\/$/, "") || "/");
}

/**
 * Runs in <head> before the body is parsed: on a first visit it marks <html>, so the
 * titles to be typed are hidden before they would show (globals.css). A fixed string,
 * with nothing interpolated; typewriter.test.ts runs it.
 */
export const typedInitScript =
  '(function(){try{if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;var p=location.pathname.replace(/^\\/[^/]+/,"").replace(/\\/$/,"")||"/";if(!localStorage.getItem("typed:"+p))document.documentElement.classList.add("typing")}catch(e){}})();';

/** Whether this page should be typed now. Never throws. */
export function shouldType(pathname: string): boolean {
  try {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    return localStorage.getItem(pageKey(pathname)) === null;
  } catch {
    return false;
  }
}

function markTyped(pathname: string) {
  try {
    localStorage.setItem(pageKey(pathname), "1");
  } catch {
    // Not saved: shouldType already said no for blocked storage.
  }
}

export type Typist = {
  order: number;
  /** Types the text; resolves when done. `skip()` says whether to finish at once. */
  run: (skip: () => boolean) => Promise<void>;
};

const queue: Typist[] = [];
let scheduled = false;
let skipping = false;

function finish() {
  skipping = true;
}

/**
 * Joins the page's sequence, which types in order. A title that hydrates later (the
 * page streams in after the header) still joins while the others type. The page counts
 * as seen only at the end, so a late title is not turned away by shouldType.
 */
export function enqueue(typist: Typist, pathname: string) {
  queue.push(typist);
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(async () => {
    skipping = false;
    addEventListener("pointerdown", finish);
    addEventListener("keydown", finish);
    await document.fonts?.ready;
    while (queue.length > 0) {
      queue.sort((a, b) => a.order - b.order);
      await queue.shift()!.run(() => skipping);
    }
    markTyped(pathname);
    removeEventListener("pointerdown", finish);
    removeEventListener("keydown", finish);
    // One frame for the last title to show plainly before the page counts as settled.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    document.documentElement.classList.remove("typing");
    scheduled = false;
  });
}

/** Waits, unless the reader asked to finish. */
export function pause(ms: number, skip: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    const end = performance.now() + ms;
    const tick = () => (skip() || performance.now() >= end ? resolve() : requestAnimationFrame(tick));
    tick();
  });
}
