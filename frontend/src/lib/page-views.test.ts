// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { arrivalFrom, countablePath, isPerson, recordPageView, UTM_HEADER } from "./page-views";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const SECRET = "a-shared-secret-of-at-least-32-characters";

const headers = (values: Record<string, string>) => new Headers(values);
const page = (extra: Record<string, string> = {}) => headers({ "user-agent": CHROME, ...extra });

describe("countablePath", () => {
  it.each([
    ["/en", "/en"],
    ["/pt-br/", "/pt-br"],
    ["/es/articles", "/es/articles"],
    ["/en/articles/sample-reading-the-fine-print", "/en/articles/sample-reading-the-fine-print"],
    ["/es/walkthroughs", "/es/walkthroughs"],
    ["/pt-br/walkthroughs/uma-guia", "/pt-br/walkthroughs/uma-guia"],
    ["/pt-br/about", "/pt-br/about"],
    ["/es/privacy", "/es/privacy"],
    ["/en/accessibility/", "/en/accessibility"],
  ])("counts %s as %s", (path, expected) => {
    expect(countablePath(path)).toBe(expected);
  });

  it.each(["/", "/fr", "/en/missing", "/en/admin", "/en/articles/a/b", "/en/articles/Upper", "/en/walkthroughs/a/b", "/en/guides", `/en/articles/${"a".repeat(200)}`])(
    "ignores %s",
    (path) => {
      expect(countablePath(path)).toBeNull();
    },
  );
});

describe("isPerson", () => {
  it("accepts a browser", () => {
    expect(isPerson(headers({ "user-agent": CHROME }))).toBe(true);
  });

  it.each([
    ["a browser prefetch", { "sec-purpose": "prefetch" }],
    ["a prerender", { "sec-purpose": "prefetch;prerender" }],
    ["an old-style prefetch", { purpose: "prefetch" }],
  ])("refuses %s", (_, extra) => {
    expect(isPerson(page(extra))).toBe(false);
  });

  it.each([
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2)",
    "facebookexternalhit/1.1",
    "curl/8.9.1",
    "python-requests/2.32",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
    "UptimeRobot/2.0 (monitor)",
    "",
  ])("refuses bots and scripts: %s", (userAgent) => {
    expect(isPerson(page({ "user-agent": userAgent }))).toBe(false);
  });
});

describe("recordPageView", () => {
  it("posts only the page to the API's internal endpoint, with the shared secret", async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
    await recordPageView("/es/about", null, { baseUrl: "http://backend:8000", secret: SECRET, fetchFn });

    expect(fetchFn).toHaveBeenCalledOnce();
    const [url, init] = fetchFn.mock.calls[0];
    expect(String(url)).toBe("http://backend:8000/api/internal/page-views");
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("authorization")).toBe(`Bearer ${SECRET}`);
    expect(JSON.parse(String(init?.body))).toEqual({ path: "/es/about" });
  });

  it("posts an arrival's source with the page", async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
    const arrival = { referrer: "https://www.linkedin.com", utm: "linkedin", country: "BR" };
    await recordPageView("/pt-br", arrival, { baseUrl: "http://backend:8000", secret: SECRET, fetchFn });

    expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).toEqual({ path: "/pt-br", arrival });
  });

  it("is off without the API address or a strong secret", async () => {
    const fetchFn = vi.fn<typeof fetch>();
    await recordPageView("/en", null, { baseUrl: undefined, secret: SECRET, fetchFn });
    await recordPageView("/en", null, { baseUrl: "http://backend:8000", secret: undefined, fetchFn });
    await recordPageView("/en", null, { baseUrl: "http://backend:8000", secret: "short", fetchFn });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("never throws when the API is down", async () => {
    const fetchFn = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fetch failed"));
    await expect(recordPageView("/en", null, { baseUrl: "http://backend:8000", secret: SECRET, fetchFn })).resolves.toBeUndefined();
  });
});

describe("arrivalFrom", () => {
  const site = { host: "underplotsociety.com.br" };

  it("a click inside the site is not an arrival", () => {
    expect(arrivalFrom(headers({ ...site, referer: "https://underplotsociety.com.br/pt-br/articles" }))).toBeNull();
    // Behind a proxy that rewrites Host, the forwarded host is the site's.
    expect(
      arrivalFrom(headers({ host: "frontend:3000", "x-forwarded-host": "underplotsociety.com.br", referer: "https://underplotsociety.com.br/" })),
    ).toBeNull();
  });

  it("a link elsewhere sends only that site's origin, the campaign and the country", () => {
    expect(
      arrivalFrom(
        headers({
          ...site,
          referer: "https://www.linkedin.com/feed/update/urn:li:activity:1?trk=x#c",
          [UTM_HEADER]: "linkedin",
          "cf-ipcountry": "BR",
        }),
      ),
    ).toEqual({ referrer: "https://www.linkedin.com", utm: "linkedin", country: "BR" });
  });

  it("a typed address or a bookmark is an arrival with no referrer", () => {
    expect(arrivalFrom(headers(site))).toEqual({ referrer: null, utm: null, country: null });
  });

  it.each(["not a url", "javascript:alert(1)", "ftp://example.org/"])("an unusable referrer (%s) counts as direct", (referer) => {
    expect(arrivalFrom(headers({ ...site, referer }))?.referrer).toBeNull();
  });
});
