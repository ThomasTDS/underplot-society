import { describe, expect, it } from "vitest";
import { fill, formatDate, formatRelease, formatReleaseEntry } from "./format";

describe("formatDate", () => {
  it.each([
    ["en", "November 18, 2026"],
    ["pt-br", "18 de novembro de 2026"],
    ["es", "18 de noviembre de 2026"],
  ] as const)("writes the date in %s", (locale, expected) => {
    expect(formatDate("2026-11-18T15:00:00+00:00", locale)).toBe(expected);
  });

  it("uses the Brazilian calendar day", () => {
    expect(formatDate("2026-11-19T01:00:00+00:00", "en")).toBe("November 18, 2026");
  });

  it("keeps a bare date on its own day", () => {
    expect(formatDate("2026-11-20", "pt-br")).toBe("20 de novembro de 2026");
  });

  it("returns nothing for an invalid date", () => {
    expect(formatDate("not a date", "en")).toBe("");
  });
});

describe("formatRelease", () => {
  // 19 Dec 2026, 08:00 in Brasília (UTC-3).
  const release = "2026-12-19T11:00:00+00:00";

  it.each([
    ["pt-br", "19/12/2026 às 8h"],
    ["es", "19/12/2026 a las 8:00"],
    ["en", "12/19/2026 at 8 AM"],
  ] as const)("writes it in numbers, in Brasília time, in %s", (locale, expected) => {
    expect(formatRelease(release, locale)).toBe(expected);
  });

  it("writes the minutes when not on the hour", () => {
    const halfPast = "2026-12-19T21:30:00+00:00";
    expect(formatRelease(halfPast, "pt-br")).toBe("19/12/2026 às 18h30");
    expect(formatRelease(halfPast, "es")).toBe("19/12/2026 a las 18:30");
    expect(formatRelease(halfPast, "en")).toBe("12/19/2026 at 6:30 PM");
  });

  it("converts to another time zone, day included", () => {
    expect(formatRelease(release, "en", "America/New_York")).toBe("12/19/2026 at 6 AM");
    expect(formatRelease(release, "es", "Europe/Madrid")).toBe("19/12/2026 a las 12:00");
    expect(formatRelease(release, "es", "America/Mexico_City")).toBe("19/12/2026 a las 5:00");
    expect(formatRelease("2026-12-19T02:00:00+00:00", "en", "America/Los_Angeles")).toBe("12/18/2026 at 6 PM");
    expect(formatRelease("2026-12-19T03:00:00+00:00", "pt-br")).toBe("19/12/2026 às 0h");
    expect(formatRelease("2026-12-19T15:00:00+00:00", "en")).toBe("12/19/2026 at 12 PM");
  });

  it("returns nothing for an invalid date or time zone", () => {
    expect(formatRelease("not a date", "en")).toBe("");
    expect(formatRelease(release, "en", "Not/A_Zone")).toBe("");
  });
});

describe("fill", () => {
  it("replaces known placeholders and keeps unknown ones", () => {
    expect(fill("Page {page} of {total} {x}", { page: 2, total: 5 })).toBe("Page 2 of 5 {x}");
  });
});

describe("formatReleaseEntry", () => {
  it("keeps a year as it is", () => {
    expect(formatReleaseEntry("1998", "pt-br")).toBe("1998");
  });

  it("writes a full date with numbers, in the language's order", () => {
    expect(formatReleaseEntry("1994-03-12", "pt-br")).toBe("12/03/1994");
    expect(formatReleaseEntry("1994-03-12", "es")).toBe("12/03/1994");
    expect(formatReleaseEntry("1994-03-12", "en")).toBe("03/12/1994");
  });
});
