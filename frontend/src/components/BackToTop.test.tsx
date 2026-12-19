import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BackToTop } from "./BackToTop";

/** Frames run when flushed, as a browser runs them after the event. */
let frames: FrameRequestCallback[] = [];
function flushFrames() {
  while (frames.length > 0) frames.shift()!(performance.now() + 10_000);
}

function scrollTo(y: number) {
  Object.defineProperty(window, "scrollY", { value: y, configurable: true });
  act(() => {
    window.dispatchEvent(new Event("scroll"));
    flushFrames();
  });
}

beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), media: query }));
  window.scrollTo = vi.fn() as typeof window.scrollTo;
  Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("BackToTop", () => {
  it("shows only once the reader is a screen down", () => {
    render(<BackToTop label="Back to top" />);
    expect(screen.queryByRole("button", { name: "Back to top" })).toBeNull();
    scrollTo(1200);
    expect(screen.getByRole("button", { name: "Back to top" })).toBeTruthy();
    scrollTo(300);
    expect(screen.queryByRole("button", { name: "Back to top" })).toBeNull();
  });

  it("goes to the top and starts the keyboard from there", () => {
    render(<BackToTop label="Back to top" />);
    scrollTo(5000);
    fireEvent.click(screen.getByRole("button", { name: "Back to top" }));
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "instant" });
    expect(document.activeElement).toBe(document.body);
  });
});
