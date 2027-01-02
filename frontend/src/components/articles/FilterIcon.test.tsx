import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AreaIcon, PlatformIcon } from "./FilterIcon";

function drawing(element: React.ReactElement) {
  const { container, unmount } = render(element);
  const svg = container.querySelector("svg");
  const found = { hidden: svg?.getAttribute("aria-hidden"), path: svg?.querySelector("path")?.getAttribute("d") };
  unmount();
  return found;
}

describe("filter drawings", () => {
  it("are decorative", () => {
    expect(drawing(<AreaIcon slug="tecnologia" />).hidden).toBe("true");
    expect(drawing(<PlatformIcon slug="super-nintendo" />).hidden).toBe("true");
  });

  it("match an area in any language, and draw a page for any other", () => {
    expect(drawing(<AreaIcon slug="technology" />).path).toBe(drawing(<AreaIcon slug="tecnologia" />).path);
    expect(drawing(<AreaIcon slug="culture" />).path).toBe(drawing(<AreaIcon slug="cultura" />).path);
    expect(drawing(<AreaIcon slug="culture" />).path).not.toBe(drawing(<AreaIcon slug="anything-else" />).path);
  });

  it("give each kind of machine its kind of controller", () => {
    const flat = drawing(<PlatformIcon slug="super-nintendo" />).path;
    const sticks = drawing(<PlatformIcon slug="playstation-2" />).path;
    const handheld = drawing(<PlatformIcon slug="playstation-portable" />).path;
    expect(new Set([flat, sticks, handheld]).size).toBe(3);
    expect(drawing(<PlatformIcon slug="mega-drive" />).path).toBe(flat);
    expect(drawing(<PlatformIcon slug="game-boy-advance" />).path).toBe(handheld);
    expect(drawing(<PlatformIcon slug="xbox-360" />).path).toBe(sticks);
    expect(drawing(<PlatformIcon slug="arcade" />).path).not.toBe(flat);
  });
});
