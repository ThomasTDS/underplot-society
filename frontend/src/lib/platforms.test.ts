import { describe, expect, it } from "vitest";
import { shortPlatform } from "./platforms";

describe("shortPlatform", () => {
  it.each([
    ["PlayStation 2", "PS2"],
    ["Super Nintendo", "SNES"],
    ["super-nintendo", "SNES"],
    ["Nintendo 64", "N64"],
    ["Game Boy Advance", "GBA"],
    ["PlayStation", "PS1"],
  ])("%s is %s", (full, short) => {
    expect(shortPlatform(full)).toBe(short);
  });

  it("keeps a platform it does not know", () => {
    expect(shortPlatform("Neo Geo Pocket")).toBe("Neo Geo Pocket");
  });
});
