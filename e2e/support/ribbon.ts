import type { Locator } from "@playwright/test";

/**
 * Whether the "coming soon" word shows whole: the four corners of its box, turned
 * with the band, all inside the cover the band is cut by.
 */
export function ribbonWordFits(card: Locator): Promise<boolean> {
  return card.locator("[data-ribbon-word]").first().evaluate((word: HTMLElement) => {
    const band = word.parentElement!;
    const box = band.parentElement!.getBoundingClientRect();
    const r = band.getBoundingClientRect();
    const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2];
    const m = new DOMMatrix(getComputedStyle(band).transform);
    const [ux, uy, vx, vy] = [m.a, m.b, -m.b, m.a];
    const [w, h] = [word.offsetWidth, word.offsetHeight];
    const ox = word.offsetLeft + w / 2 - band.offsetWidth / 2;
    const oy = word.offsetTop + h / 2 - band.offsetHeight / 2;
    return [-1, 1].every((sx) =>
      [-1, 1].every((sy) => {
        const along = ox + (sx * w) / 2;
        const across = oy + (sy * h) / 2;
        const x = cx + along * ux + across * vx;
        const y = cy + along * uy + across * vy;
        return x >= box.left - 0.5 && x <= box.right + 0.5 && y >= box.top - 0.5 && y <= box.bottom + 0.5;
      }),
    );
  });
}
