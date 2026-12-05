import { render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getAlternates } from "@/i18n/alternates";
import { AddressAlternates } from "./AddressAlternates";

afterEach(() => window.history.replaceState(null, "", "/"));

describe("AddressAlternates", () => {
  it("offers the browser's address in each language, and clears it when gone", () => {
    window.history.replaceState(null, "", "/pt-br/articles/no-such-article");
    const { unmount } = render(<AddressAlternates />);

    expect(getAlternates()).toEqual({
      en: "/en/articles/no-such-article",
      "pt-br": "/pt-br/articles/no-such-article",
      es: "/es/articles/no-such-article",
    });
    unmount();
    expect(getAlternates()).toBeNull();
  });
});
