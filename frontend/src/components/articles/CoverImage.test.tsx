import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CARD_COVER_SIZES, CoverImage, OPENING_COVER_SIZES } from "./ArticleCard";

const cover = { url: "https://site.test/a.webp", alt: "A raven", width: 2400, height: 1500 };
const variants = [
  { url: "https://site.test/a-480.webp", width: 480, height: 300 },
  { url: "https://site.test/a-1024.webp", width: 1024, height: 640 },
];

describe("CoverImage", () => {
  it("offers the smaller copies and the full image, sized for a card", () => {
    const { container } = render(<CoverImage cover={{ ...cover, variants }} />);
    const img = container.querySelector("img");
    expect(img?.getAttribute("srcset")).toBe(
      "https://site.test/a-480.webp 480w, https://site.test/a-1024.webp 1024w, https://site.test/a.webp 2400w",
    );
    expect(img?.getAttribute("sizes")).toBe(CARD_COVER_SIZES);
    expect(img?.getAttribute("src")).toBe(cover.url);
  });

  it("takes the sizes of where it shows", () => {
    const { container } = render(<CoverImage cover={{ ...cover, variants }} sizes={OPENING_COVER_SIZES} />);
    expect(container.querySelector("img")?.getAttribute("sizes")).toBe(OPENING_COVER_SIZES);
  });

  it("is a plain image without smaller copies", () => {
    const { container } = render(<CoverImage cover={cover} />);
    const img = container.querySelector("img");
    expect(img?.hasAttribute("srcset")).toBe(false);
    expect(img?.hasAttribute("sizes")).toBe(false);
  });
});
