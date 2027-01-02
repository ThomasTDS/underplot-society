import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getMessages } from "@/i18n/dictionaries";
import type { FilterCount } from "@/lib/content-api";
import { choicePath, CountedFilter, parseSlugs } from "./CountedFilter";

const text = getMessages("en").articles;
const labels = { filter: text.filterLabel, all: text.allAreas };
const choices: FilterCount[] = [
  { slug: "videogames", name: "Videogames", published: 5 },
  { slug: "technology", name: "Technology", published: 3 },
  { slug: "culture", name: "Culture", published: 1 },
];
const path = (slugs: readonly string[]) => choicePath("/en/articles", "area", slugs);

function links(current: string[]) {
  const { unmount } = render(<CountedFilter choices={choices} total={10} current={current} path={path} labels={labels} />);
  const found = Object.fromEntries(
    screen.getAllByRole("link").map((a) => [a.textContent, { href: a.getAttribute("href"), current: a.getAttribute("aria-current") }]),
  );
  unmount();
  return found;
}

describe("counted filter", () => {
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

describe("counted filter names", () => {
  it("show as given, or as the page shows them", () => {
    const { container, unmount } = render(
      <CountedFilter choices={choices} total={10} current={[]} path={path} labels={labels} label={(c) => c.name.toUpperCase()} />,
    );
    expect([...container.querySelectorAll("a")].map((a) => a.textContent)).toEqual(["All areas 10", "VIDEOGAMES 5", "TECHNOLOGY 3", "CULTURE 1"]);
    unmount();
  });
});

describe("choice addresses", () => {
  it("reads a choice, each slug once", () => {
    expect(parseSlugs(undefined)).toEqual([]);
    expect(parseSlugs("culture,technology,culture")).toEqual(["culture", "technology"]);
    expect(parseSlugs("")).toBeNull();
    expect(parseSlugs("culture,,technology")).toBeNull();
    expect(parseSlugs("Culture")).toBeNull();
    expect(parseSlugs(["culture", "technology"])).toBeNull();
  });

  it("gives each choice one address", () => {
    expect(choicePath("/es/articles", "area", [])).toBe("/es/articles");
    expect(choicePath("/es/articles", "area", ["tecnologia", "cultura"])).toBe("/es/articles?area=cultura,tecnologia");
    expect(choicePath("/es/walkthroughs", "platform", ["super-nintendo"])).toBe("/es/walkthroughs?platform=super-nintendo");
  });
});
