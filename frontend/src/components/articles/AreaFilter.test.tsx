import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getMessages } from "@/i18n/dictionaries";
import type { AreaFilterData } from "@/lib/content-api";
import { AreaFilter, articlesPath, parseAreas } from "./AreaFilter";

const labels = getMessages("en").articles;
const filter: AreaFilterData = {
  areas: [
    { slug: "videogames", name: "Videogames", published: 5 },
    { slug: "technology", name: "Technology", published: 3 },
    { slug: "culture", name: "Culture", published: 1 },
  ],
  published: 10,
};

function links(current: string[]) {
  const { unmount } = render(<AreaFilter filter={filter} current={current} lang="en" labels={labels} />);
  const found = Object.fromEntries(
    screen.getAllByRole("link").map((a) => [a.textContent, { href: a.getAttribute("href"), current: a.getAttribute("aria-current") }]),
  );
  unmount();
  return found;
}

describe("area filter", () => {
  it("shows every article's count on All, and each area's on its link", () => {
    expect(Object.keys(links([]))).toEqual(["All areas 10", "Videogames 5", "Technology 3", "Culture 1"]);
  });

  it("turns an area on from every article", () => {
    expect(links([])).toEqual({
      "All areas 10": { href: "/en/articles", current: "page" },
      "Videogames 5": { href: "/en/articles?area=videogames", current: null },
      "Technology 3": { href: "/en/articles?area=technology", current: null },
      "Culture 1": { href: "/en/articles?area=culture", current: null },
    });
  });

  it("adds an area to the one on, and turns the one on off", () => {
    expect(links(["technology"])).toEqual({
      "All areas 10": { href: "/en/articles", current: null },
      "Videogames 5": { href: "/en/articles?area=technology,videogames", current: null },
      "Technology 3": { href: "/en/articles", current: "page" },
      "Culture 1": { href: "/en/articles?area=culture,technology", current: null },
    });
  });

  it("with several on, each is current, and the last one missing gives every article", () => {
    expect(links(["videogames", "culture"])).toEqual({
      "All areas 10": { href: "/en/articles", current: null },
      "Videogames 5": { href: "/en/articles?area=culture", current: "true" },
      "Technology 3": { href: "/en/articles", current: null },
      "Culture 1": { href: "/en/articles?area=videogames", current: "true" },
    });
  });
});

describe("area choice addresses", () => {
  it("reads a choice of areas, each once", () => {
    expect(parseAreas(undefined)).toEqual([]);
    expect(parseAreas("culture,technology,culture")).toEqual(["culture", "technology"]);
    expect(parseAreas("")).toBeNull();
    expect(parseAreas("culture,,technology")).toBeNull();
    expect(parseAreas("Culture")).toBeNull();
    expect(parseAreas(["culture", "technology"])).toBeNull();
  });

  it("gives each choice one address", () => {
    expect(articlesPath("es", [])).toBe("/es/articles");
    expect(articlesPath("es", ["tecnologia", "cultura"])).toBe("/es/articles?area=cultura,tecnologia");
  });
});
