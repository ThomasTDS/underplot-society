import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { THEME_STORAGE_KEY, setThemeChoice } from "./theme";
import { ThemeSwitcher } from "./ThemeSwitcher";

const html = document.documentElement;
const labels = getMessages("en").theme;

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete html.dataset.theme;
});

function current() {
  return screen.getByRole("button").getAttribute("aria-label");
}

describe("ThemeSwitcher", () => {
  it.each(locales)("says the current choice and goes through the three in %s", (locale) => {
    const localized = getMessages(locale).theme;
    render(<ThemeSwitcher labels={localized} />);

    const seen = [0, 1, 2, 3].map(() => {
      const name = current();
      fireEvent.click(screen.getByRole("button"));
      return name;
    });
    expect(seen).toEqual(
      (["system", "light", "dark", "system"] as const).map((choice) => `${localized.legend}: ${localized[choice]}`),
    );
  });

  it("shows the saved choice", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    render(<ThemeSwitcher labels={labels} />);
    expect(current()).toBe("Theme: Dark");
  });

  it("applies and saves each choice, and automatic clears it", () => {
    render(<ThemeSwitcher labels={labels} />);
    const button = screen.getByRole("button");

    for (const theme of ["light", "dark"]) {
      fireEvent.click(button);
      expect(html.dataset.theme).toBe(theme);
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe(theme);
    }

    fireEvent.click(button);
    expect(html.hasAttribute("data-theme")).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it("updates when the choice changes elsewhere", () => {
    render(<ThemeSwitcher labels={labels} />);
    act(() => setThemeChoice("dark"));
    expect(current()).toBe("Theme: Dark");
  });

  it("has no detectable accessibility problems", async () => {
    const { container } = render(<ThemeSwitcher labels={labels} />);
    const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});
