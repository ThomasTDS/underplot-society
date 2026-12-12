import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Typed } from "./Typed";
import { pageKey } from "./typewriter";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  history.replaceState(null, "", "/en/articles/x");
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function flush(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

/** The text a screen reader gets: everything outside aria-hidden. */
function spoken(el: Element) {
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll("[aria-hidden]").forEach((n) => n.remove());
  return copy.textContent;
}

describe("Typed", () => {
  it("keeps the whole text in place and in its name while it types, then shows it plainly", async () => {
    render(<Typed as="h1" text="Monster Rancher" />);
    const heading = screen.getByRole("heading", { level: 1, name: "Monster Rancher" });
    expect(document.documentElement.classList.contains("typing")).toBe(true);
    await flush(40);
    expect(heading.hasAttribute("data-typing")).toBe(true);
    expect(spoken(heading)).toBe("Monster Rancher");
    expect(screen.getByRole("heading", { name: "Monster Rancher" })).toBe(heading);

    await flush(5000);
    expect(heading.hasAttribute("data-typing")).toBe(false);
    expect(document.documentElement.classList.contains("typing")).toBe(false);
    expect(heading.textContent).toBe("Monster Rancher");
    expect(localStorage.getItem(pageKey("/en/articles/x"))).toBe("1");
  });

  it("keeps a link's name and a paragraph's text whole while they type", async () => {
    history.replaceState(null, "", "/en");
    document.body.dataset.home = "";
    render(
      <>
        <Typed href="/en" text="Underplot Society" scope="home" />
        <Typed as="p" text="Beneath the Surface." scope="home" order={1} />
      </>,
    );
    await flush(40);
    expect(screen.getByRole("link", { name: "Underplot Society" }).hasAttribute("data-typing")).toBe(true);
    // Waiting for its turn, the paragraph is whole (globals.css only makes it transparent).
    const motto = screen.getByText("Beneath the Surface.").closest("p")!;
    expect(motto.textContent).toBe("Beneath the Surface.");
    await flush(1600);
    expect(motto.hasAttribute("data-typing")).toBe(true);
    expect(spoken(motto)).toBe("Beneath the Surface.");
    await flush(5000);
    expect(motto.hasAttribute("data-typing")).toBe(false);
    expect(motto.textContent).toBe("Beneath the Surface.");
    delete document.body.dataset.home;
  });

  it("types a title that arrives while another types, and keeps the first one shown", async () => {
    render(<Typed as="p" text="Beneath the Surface." />);
    await flush(100);
    const first = screen.getByText("Beneath the Surface.").closest("p")!;
    expect(first.hasAttribute("data-typing")).toBe(true);

    // The page streams in after the header: its title registers later.
    render(<Typed as="h1" text="Latest articles" order={2} />);
    const late = screen.getByRole("heading", { level: 1 });
    await flush(5000);
    // Only a title that was typed is marked done; one turned away is just shown.
    expect(first.hasAttribute("data-typed-done")).toBe(true);
    expect(late.hasAttribute("data-typed-done")).toBe(true);
    expect(localStorage.getItem(pageKey("/en/articles/x"))).toBe("1");
  });

  it("does not type a page already seen", () => {
    localStorage.setItem(pageKey("/en/articles/x"), "1");
    render(<Typed as="h1" text="Seen" />);
    expect(screen.getByRole("heading").hasAttribute("data-typing")).toBe(false);
  });

  it("types the header's titles only on the home page", () => {
    render(<Typed text="Underplot Society" scope="home" />);
    expect(screen.getByText("Underplot Society").hasAttribute("data-typing")).toBe(false);
  });

  it("finishes at once on a key", async () => {
    render(<Typed as="h1" text="A long title that would take a while to type" />);
    await flush(100);
    await act(async () => {
      dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(screen.getByRole("heading").hasAttribute("data-typing")).toBe(false);
  });
});
