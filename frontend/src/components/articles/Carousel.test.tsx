import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Carousel } from "./Carousel";
import { CoverImage } from "./ArticleCard";

type Callback = (entries: { isIntersecting: boolean; target: Element }[]) => void;
let observers: { callback: Callback; options?: IntersectionObserverInit; targets: Element[] }[] = [];

beforeEach(() => {
  observers = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      targets: Element[] = [];
      constructor(callback: Callback, options?: IntersectionObserverInit) {
        observers.push({ callback, options, targets: this.targets });
      }
      observe(target: Element) {
        this.targets.push(target);
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
});

afterEach(() => vi.unstubAllGlobals());

const cover = (name: string) => ({ url: `https://site.test/${name}.webp`, alt: name, width: 1200, height: 750 });

describe("Carousel covers", () => {
  it("loads a waiting cover when its card comes within a row's width", () => {
    const { container } = render(
      <Carousel previous="Previous" next="Next">
        <CoverImage cover={cover("first")} />
        <CoverImage cover={cover("far")} deferred />
      </Carousel>,
    );
    const far = container.querySelector<HTMLImageElement>("img[data-src]");
    expect(far).not.toBeNull();
    expect(observers).toHaveLength(1);
    expect(observers[0].options?.rootMargin).toBe("0px 100% 0px 100%");
    expect(observers[0].targets).toEqual([far]);

    act(() => observers[0].callback([{ isIntersecting: false, target: far! }]));
    expect(far!.getAttribute("src")).toBeNull();

    act(() => observers[0].callback([{ isIntersecting: true, target: far! }]));
    expect(far!.getAttribute("src")).toBe("https://site.test/far.webp");
    expect(far!.hasAttribute("data-src")).toBe(false);
  });

  it("watches nothing when no cover waits", () => {
    render(
      <Carousel previous="Previous" next="Next">
        <CoverImage cover={cover("first")} />
      </Carousel>,
    );
    expect(observers).toHaveLength(0);
  });
});
