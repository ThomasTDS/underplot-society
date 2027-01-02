import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getMessages } from "@/i18n/dictionaries";
import { parseCategories, type ReviewCategory, type ReviewCategoryCount } from "@/lib/content-api";
import { reviewLabels } from "./ReviewCard";
import { ReviewFilters, reviewsPath } from "./ReviewFilters";

const labels = reviewLabels(getMessages("en"));
const counts: ReviewCategoryCount[] = [
  { category: "videogames", published: 2, scheduled: false },
  { category: "card-games", published: 1, scheduled: false },
  { category: "tabletop-rpg", published: 1, scheduled: false },
];

function links(current: ReviewCategory[], given = counts) {
  const { unmount } = render(<ReviewFilters counts={given} current={current} lang="en" labels={labels} />);
  const found = Object.fromEntries(
    screen.getAllByRole("link").map((a) => [a.dataset.category, { href: a.getAttribute("href"), current: a.getAttribute("aria-current") }]),
  );
  // Unmounted here, before the file ends: nothing is left for React to run once the page is gone.
  unmount();
  return found;
}

describe("review filters", () => {
  it("keeps the words searched for on every link", () => {
    render(<ReviewFilters counts={counts} current={["card-games"]} lang="en" labels={labels} q="deck builder" />);
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual([
      "/en/reviews?q=deck+builder",
      "/en/reviews?category=videogames,card-games&q=deck+builder",
      "/en/reviews?q=deck+builder",
      "/en/reviews?category=card-games,tabletop-rpg&q=deck+builder",
    ]);
  });

  it("turns a kind on from every review", () => {
    expect(links([])).toEqual({
      all: { href: "/en/reviews", current: "page" },
      videogames: { href: "/en/reviews/videogames", current: null },
      "card-games": { href: "/en/reviews/card-games", current: null },
      "tabletop-rpg": { href: "/en/reviews/tabletop-rpg", current: null },
    });
  });

  it("adds a kind to the one on, and turns the one on off", () => {
    expect(links(["card-games"])).toEqual({
      all: { href: "/en/reviews", current: null },
      videogames: { href: "/en/reviews?category=videogames,card-games", current: null },
      "card-games": { href: "/en/reviews", current: "page" },
      "tabletop-rpg": { href: "/en/reviews?category=card-games,tabletop-rpg", current: null },
    });
  });

  it("with several on, each is current, and the last one missing gives every review", () => {
    expect(links(["videogames", "tabletop-rpg"])).toEqual({
      all: { href: "/en/reviews", current: null },
      videogames: { href: "/en/reviews/tabletop-rpg", current: "true" },
      "card-games": { href: "/en/reviews", current: null },
      "tabletop-rpg": { href: "/en/reviews/videogames", current: "true" },
    });
  });

  it("counts only the kinds listed as every kind", () => {
    const two = counts.map((c) => (c.category === "tabletop-rpg" ? { ...c, published: 0 } : c));
    expect(links(["videogames"], two)["card-games"]).toEqual({ href: "/en/reviews", current: null });
  });
});

describe("review choice addresses", () => {
  it("reads a choice of kinds, in the site's order", () => {
    expect(parseCategories(undefined)).toEqual([]);
    expect(parseCategories("tabletop-rpg,videogames,videogames")).toEqual(["videogames", "tabletop-rpg"]);
    expect(parseCategories("videogames,movies")).toBeNull();
    expect(parseCategories("")).toBeNull();
    expect(parseCategories(["videogames", "card-games"])).toBeNull();
  });

  it("gives each choice one address", () => {
    expect(reviewsPath("es", [])).toBe("/es/reviews");
    expect(reviewsPath("es", ["card-games"])).toBe("/es/reviews/card-games");
    expect(reviewsPath("es", ["tabletop-rpg", "videogames"])).toBe("/es/reviews?category=videogames,tabletop-rpg");
  });
});
