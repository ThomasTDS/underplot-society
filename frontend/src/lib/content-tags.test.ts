import { describe, expect, it } from "vitest";
import { contentTags, isContentTag } from "./content-tags";

describe("content tags", () => {
  it("tags every entry with content and its own tag", () => {
    expect(contentTags.list("pt-br")).toEqual(["content", "articles:pt-br"]);
    expect(contentTags.areas("es")).toEqual(["content", "areas:es"]);
    expect(contentTags.article("en", "my-slug")).toEqual(["content", "article:en:my-slug"]);
    expect(contentTags.walkthroughs("en")).toEqual(["content", "walkthroughs:en"]);
    expect(contentTags.walkthrough("es", "una-guia")).toEqual(["content", "walkthrough:es:una-guia"]);
    expect(contentTags.reviews("es")).toEqual(["content", "reviews:es"]);
    expect(contentTags.review("en", "a-review")).toEqual(["content", "review:en:a-review"]);
    expect(contentTags.survey("pt-br")).toEqual(["content", "survey:pt-br"]);
  });

  it.each(["content", "articles:en", "areas:pt-br", "article:es:un-articulo", "article:pt-br:a1", "walkthroughs:es", "walkthrough:pt-br:guia-1", "reviews:pt-br", "review:es:una-resena", "survey:en"])("accepts %s", (tag) => {
    expect(isContentTag(tag)).toBe(true);
  });

  it.each(["", "Content", "articles:fr", "article:en:", "article:en:Bad_Slug", "article:en:a--b", "articles:en;drop", "walkthroughs:fr", "walkthrough:en:", "guides:en", "reviews:fr", "review:en:", "survey:fr", "survey:en:x", 42, null, `article:en:${"a".repeat(260)}`])(
    "rejects %j",
    (tag) => {
      expect(isContentTag(tag)).toBe(false);
    },
  );
});
