import { afterEach, describe, expect, it, vi } from "vitest";
import { pageKey, shouldType, typedInitScript } from "./typewriter";

const html = document.documentElement;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  html.classList.remove("typing");
});

function motion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce && query.includes("reduce") }));
}

function runInitScript(pathname: string) {
  history.replaceState(null, "", pathname);
  new Function(typedInitScript)();
}

describe("page key", () => {
  it.each([
    ["/pt-br", "typed:/"],
    ["/en/", "typed:/"],
    ["/es/articles", "typed:/articles"],
    ["/en/articles/some-slug", "typed:/articles/some-slug"],
  ])("%s is %s", (path, key) => {
    expect(pageKey(path)).toBe(key);
  });
});

describe("init script", () => {
  it("marks a first visit, and only a first visit", () => {
    motion(false);
    runInitScript("/en/articles/a");
    expect(html.classList.contains("typing")).toBe(true);

    html.classList.remove("typing");
    localStorage.setItem(pageKey("/en/articles/a"), "1");
    runInitScript("/pt-br/articles/a");
    expect(html.classList.contains("typing")).toBe(false);
  });

  it("uses the same key as the component", () => {
    motion(false);
    localStorage.setItem(pageKey("/es"), "1");
    runInitScript("/en");
    expect(html.classList.contains("typing")).toBe(false);
  });

  it("does nothing for reduced motion", () => {
    motion(true);
    runInitScript("/en");
    expect(html.classList.contains("typing")).toBe(false);
  });

  it("does nothing when storage is blocked", () => {
    motion(false);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(() => runInitScript("/en")).not.toThrow();
    expect(html.classList.contains("typing")).toBe(false);
    expect(shouldType("/en")).toBe(false);
  });
});

describe("shouldType", () => {
  it("is true on a first visit and false after", () => {
    motion(false);
    expect(shouldType("/en/articles/b")).toBe(true);
    localStorage.setItem(pageKey("/en/articles/b"), "1");
    expect(shouldType("/en/articles/b")).toBe(false);
  });

  it("is false for reduced motion", () => {
    motion(true);
    expect(shouldType("/en/articles/c")).toBe(false);
  });
});
