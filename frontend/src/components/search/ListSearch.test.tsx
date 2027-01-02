import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getMessages } from "@/i18n/dictionaries";
import { ListSearch } from "./ListSearch";

const labels = getMessages("en").search;

describe("list search", () => {
  it("sends the words to the list as filtered now, the filters as hidden fields", () => {
    const { container, unmount } = render(<ListSearch action="/en/articles?area=videogames&q=old&page=3" q="zelda" labels={labels} />);
    const form = screen.getByRole("search");
    expect(form.getAttribute("action")).toBe("/en/articles");
    expect(form.getAttribute("method")).toBe("get");
    expect(screen.getByRole("searchbox", { name: "Search" })).toHaveProperty("value", "zelda");
    const hidden = [...container.querySelectorAll<HTMLInputElement>("input[type=hidden]")].map((input) => [input.name, input.value]);
    // The page starts over and the old words give way to the new.
    expect(hidden).toEqual([["area", "videogames"]]);
    expect(screen.queryByRole("link")).toBeNull();
    unmount();
  });

  it("links back to the whole list once something is on", () => {
    const { unmount } = render(<ListSearch action="/en/walkthroughs" q={undefined} clearHref="/en/walkthroughs" labels={labels} />);
    expect(screen.getByRole("link", { name: "Clear filters" }).getAttribute("href")).toBe("/en/walkthroughs");
    unmount();
  });
});
