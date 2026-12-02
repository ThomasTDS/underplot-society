// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => {} }));

const { GET } = await import("./route");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("security.txt", () => {
  it("names the contact, an expiry under a year ahead and the canonical address", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-01T15:30:00Z"), toFake: ["Date"] });
    vi.stubEnv("SITE_URL", "https://underplotsociety.com.br");

    const response = await GET();

    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(await response.text()).toBe(
      [
        "Contact: mailto:contato@underplotsociety.com.br",
        "Expires: 2027-05-30T00:00:00.000Z",
        "Preferred-Languages: pt, en, es",
        "Canonical: https://underplotsociety.com.br/.well-known/security.txt",
        "",
      ].join("\n"),
    );
  });

  it("leaves out the canonical address when the site's address is not set", async () => {
    vi.stubEnv("SITE_URL", "");
    expect(await (await GET()).text()).not.toContain("Canonical:");
  });
});
