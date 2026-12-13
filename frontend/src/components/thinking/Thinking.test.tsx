import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { Thinking } from "./Thinking";

afterEach(cleanup);

describe("Thinking", () => {
  it.each(locales)("says it is thinking, in %s, with the dots left out of what is read", (locale) => {
    const label = getMessages(locale).articles.thinking;
    render(<Thinking label={label} />);

    const status = screen.getByRole("status");
    const art = [...status.querySelectorAll("img")];
    expect(art.map((img) => img.getAttribute("src"))).toEqual(["/thinking-white.webp", "/thinking-black.webp"]);
    expect(art.map((img) => img.getAttribute("alt"))).toEqual(["", ""]);
    expect(status.querySelector("[aria-hidden='true']")?.textContent).toBe("...");
    expect(status.textContent).toBe(`${label}...`);
  });

  it("has no accessibility problems", async () => {
    const { container } = render(<Thinking label="Pensando" />);
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
