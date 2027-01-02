import { describe, expect, it } from "vitest";
import { parseSearch, withParams } from "./search";

describe("parseSearch", () => {
  it("reads the words, with the spaces tidied", () => {
    expect(parseSearch("  majora   mask ")).toBe("majora mask");
  });

  it("is no search when absent, blank or of one letter", () => {
    expect(parseSearch(undefined)).toBeUndefined();
    expect(parseSearch("   ")).toBeUndefined();
    expect(parseSearch("a")).toBeUndefined();
  });

  it("cuts to the 100 characters the API takes", () => {
    expect(parseSearch("x".repeat(150))).toHaveLength(100);
  });

  it("refuses an address the form never makes", () => {
    expect(parseSearch(["a", "b"])).toBeNull();
  });
});

describe("withParams", () => {
  it("adds to the address, keeping its commas, and leaves out what has no value", () => {
    expect(withParams("/en/articles?area=b,a", { q: "zelda 64%", page: 2 })).toBe("/en/articles?area=b,a&q=zelda+64%25&page=2");
    expect(withParams("/en/articles", { q: undefined, page: undefined })).toBe("/en/articles");
  });
});
