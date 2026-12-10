import { expect, test, type APIRequestContext } from "@playwright/test";
import { API_URL, BASE_URL } from "../../playwright.config";
import { canReachBackend, tinker } from "../../support/backend";
import { samples } from "../../support/content";
import { locales } from "../../support/locales";
import { testSlug } from "../../support/test-data";

/**
 * The OWASP API Security Top 10 (2023), risk by risk, against the local stack.
 * https://owasp.org/API-Security/editions/2023/en/0x11-t10/
 *
 * The API is public and read-only: no accounts, no writes. Most risks are about
 * what it must not let anyone do or see. Where a risk does not apply, the reason is
 * written in its group. Unit and backend tests cover the details (see
 * docs/traceability.md); these show the running stack behaves the same way.
 * Run only against the local stack (docs/security/testing-scope.md).
 */

const api = (path: string) => `${API_URL}${path}`;
const site = (path: string) => `${BASE_URL}${path}`;

/** Every key of a JSON value, nested ones as "a.b". */
function keysOf(value: unknown, prefix = ""): string[] {
  if (Array.isArray(value)) return value.flatMap((item) => keysOf(item, prefix));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => [`${prefix}${key}`, ...keysOf(child, `${prefix}${key}.`)]);
  }
  return [];
}

/** A request as Cloudflare forwards it: from the internet. */
const FROM_INTERNET = { "CF-Connecting-IP": "203.0.113.7" };

/** The local stack's revalidation secret (compose.yaml); never a server's. */
const LOCAL_SECRET = process.env.REVALIDATE_SECRET ?? "local-stack-revalidate-secret-not-for-servers";

const contentPaths = (locale = "en") => [
  `/api/v1/${locale}/areas`,
  `/api/v1/${locale}/articles`,
  `/api/v1/${locale}/articles/${samples.en.slug}`,
];

test.describe("API1 Broken object level authorization", () => {
  test.skip(!canReachBackend, "needs the local Docker stack");
  test.describe.configure({ mode: "serial" });

  const slug = testSlug("unpublished");
  let articleId = "";

  test.beforeAll(() => {
    articleId = tinker(
      [
        "$a = App\\Models\\Article::create(['area_id' => App\\Models\\Area::orderBy('position')->value('id')]);",
        `foreach (['en','pt-br','es'] as $l) { $a->translations()->create(['locale' => $l, 'slug' => '${slug}', 'title' => 'Unpublished ${slug}', 'summary' => 'S.', 'body' => 'B.']); }`,
        "echo $a->id;",
      ].join(" "),
    );
  });

  test.afterAll(() => {
    if (articleId) tinker(`App\\Models\\Article::find(${articleId})?->delete();`);
  });

  async function cannotBeRead(request: APIRequestContext) {
    for (const locale of locales) {
      expect((await request.get(api(`/api/v1/${locale}/articles/${slug}`))).status(), locale).toBe(404);
      expect(await (await request.get(api(`/api/v1/${locale}/articles?per_page=100`))).text()).not.toContain(slug);
    }
  }

  test("a draft cannot be read by its slug or found in a list, in any language", async ({ request }) => {
    await cannotBeRead(request);
  });

  test("nor can an article scheduled for later", async ({ request }) => {
    tinker(`App\\Models\\Article::find(${articleId})->publish(now()->addDay());`);
    await cannotBeRead(request);
  });

  test("objects are reached by their public slug only, never by their database id", async ({ request }) => {
    for (const id of [articleId, "1"]) {
      expect((await request.get(api(`/api/v1/en/articles/${id}`))).status(), `id ${id}`).toBe(404);
    }
  });
});

test.describe("API2 Broken authentication", () => {
  // The public API has no accounts. What needs a credential are the internal
  // endpoints (shared secret) and the admin panel (password and two-factor code,
  // tested in backend/tests/Feature/Admin/AdminAuthenticationTest.php).

  test("recording a page view needs the site's secret", async ({ request }) => {
    for (const authorization of [undefined, "Bearer wrong", `Bearer ${"x".repeat(40)}`]) {
      const response = await request.post(api("/api/internal/page-views"), {
        headers: authorization ? { Authorization: authorization } : {},
        data: { path: "/en" },
      });
      expect(response.status(), String(authorization)).toBe(404);
    }
  });

  test("the site's internal endpoints refuse a request from the internet, even with the right secret", async ({ request }) => {
    const headers = { ...FROM_INTERNET, Authorization: `Bearer ${LOCAL_SECRET}` };
    const revalidate = await request.post(site("/internal/revalidate"), { headers, data: { tags: ["content"] } });
    expect(revalidate.status()).toBe(404);
    const exists = await request.get(site(`/internal/article-exists?locale=en&slug=${samples.en.slug}`), { headers });
    expect(exists.status()).toBe(404);
  });

  test("the admin panel asks for a sign-in", async ({ request }) => {
    for (const path of ["/admin", "/admin/articles", "/admin/media"]) {
      const response = await request.get(api(path), { maxRedirects: 0 });
      expect(response.status(), path).toBe(302);
      expect(new URL(response.headers().location!, API_URL).pathname, path).toBe("/admin/login");
    }
  });
});

test.describe("API3 Broken object property level authorization", () => {
  // Read-only: no property can be written, so mass assignment does not apply (API5
  // shows every write is refused). What remains is what responses expose.

  const INTERNAL = /(^|\.)(id|\w+_id|status|created_at|deleted_at|password|email|user|author|views|path|disk|file)$/;

  test("responses carry no internal properties", async ({ request }) => {
    for (const locale of locales) {
      for (const path of [...contentPaths(locale).slice(0, 2), `/api/v1/${locale}/articles/${samples[locale].slug}`]) {
        const response = await request.get(api(path));
        expect(response.status(), path).toBe(200);
        const exposed = keysOf(await response.json()).filter((key) => INTERNAL.test(key));
        expect(exposed, path).toEqual([]);
      }
    }
  });
});

test.describe("API4 Unrestricted resource consumption", () => {
  // The per-visitor rate limit (429) is raised on the local stack so the suites can
  // run, so it is tested in backend/tests/Feature/Api/RateLimitAndCacheTest.php.

  test("a page size over the limit, or an absurd page number, is refused", async ({ request }) => {
    for (const query of ["per_page=1000", "per_page=0", "page=0", "page=99999999999999999999", "page=-1"]) {
      expect((await request.get(api(`/api/v1/en/articles?${query}`))).status(), query).toBe(422);
    }
  });

  test("a made-up forwarded address does not start a new count", async ({ request }) => {
    const remaining: number[] = [];
    for (const address of ["198.51.100.1", "198.51.100.2", "198.51.100.3"]) {
      const response = await request.get(api("/api/v1/en/areas"), { headers: { "X-Forwarded-For": address } });
      expect(response.status()).toBe(200);
      remaining.push(Number(response.headers()["x-ratelimit-remaining"]));
    }
    expect(new Set(remaining).size, `remaining: ${remaining.join(", ")}`).toBeGreaterThan(1);
  });

  test("oversized input is refused quickly, without an error", async ({ request }) => {
    const long = "a".repeat(5000);
    for (const path of [`/api/v1/en/articles/${long}`, `/api/v1/en/articles?area=${long}`, `/api/v1/en/articles?area[]=x&area[]=y`]) {
      const started = Date.now();
      const response = await request.get(api(path));
      expect(response.status(), path.slice(0, 40)).toBeLessThan(500);
      expect(response.status(), path.slice(0, 40)).toBeGreaterThanOrEqual(400);
      expect(Date.now() - started, "answered within a second").toBeLessThan(1000);
    }
  });
});

test.describe("API5 Broken function level authorization", () => {
  test("no content endpoint accepts a write", async ({ request }) => {
    for (const path of contentPaths()) {
      for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
        const response = await request.fetch(api(path), { method, data: { title: "changed" } });
        expect(response.status(), `${method} ${path}`).toBe(405);
      }
    }
  });

  test("the admin panel is not served on the site's host", async ({ request }) => {
    const response = await request.get(site("/admin"));
    expect(response.status()).toBe(404);
  });

  test("a browser on another site may only read", async ({ request }) => {
    const preflight = await request.fetch(api("/api/v1/en/articles"), {
      method: "OPTIONS",
      headers: { Origin: "https://another-site.example", "Access-Control-Request-Method": "DELETE" },
    });
    expect(preflight.headers()["access-control-allow-methods"]).toBe("GET, HEAD");
    expect(preflight.headers()["access-control-allow-credentials"]).toBeUndefined();
  });
});

test.describe("API6 Unrestricted access to sensitive business flows", () => {
  // The one flow worth abusing is the page view count. A visitor cannot reach it:
  // only the site's own server records views (bots and prefetches are not counted,
  // see tests/ui/page-views.spec.ts).

  test("a visitor cannot add page views, even knowing the secret", async ({ request }) => {
    const response = await request.post(api("/api/internal/page-views"), {
      headers: { ...FROM_INTERNET, Authorization: `Bearer ${LOCAL_SECRET}` },
      data: { path: "/en" },
    });
    expect(response.status()).toBe(404);
  });

  test("nor by asking the proxy to drop the header that marks a request from the internet", async ({ request }) => {
    const response = await request.post(api("/api/internal/page-views"), {
      headers: { ...FROM_INTERNET, Connection: "CF-Connecting-IP", Authorization: `Bearer ${LOCAL_SECRET}` },
      data: { path: "/en" },
    });
    expect(response.status()).toBe(404);
  });
});

test.describe("API7 Server-side request forgery", () => {
  // No endpoint takes an address to fetch. The backend calls only the site's
  // configured revalidation address; the site calls only the configured API.

  test("an address passed as a parameter is refused, not fetched", async ({ request }) => {
    for (const target of ["http://169.254.169.254/latest/meta-data/", "http://127.0.0.1:5432/", "file:///etc/passwd"]) {
      const response = await request.get(api(`/api/v1/en/articles?area=${encodeURIComponent(target)}`));
      expect(response.status(), target).toBe(422);
    }
  });
});

test.describe("API8 Security misconfiguration", () => {
  const errors = ["/api/v1/en/articles/no-such-article", "/api/v1/xx/articles", "/api/v1/en/articles?per_page=abc"];

  test("responses do not name the server software", async ({ request }) => {
    for (const path of [...contentPaths(), ...errors, "/api/health"]) {
      const headers = (await request.get(api(path))).headers();
      expect(headers["x-powered-by"], path).toBeUndefined();
      expect(headers.server ?? "", path).not.toMatch(/php|nginx|apache|laravel|\d/i);
    }
  });

  test("errors are short JSON, with no trace, file or query", async ({ request }) => {
    for (const path of errors) {
      const response = await request.get(api(path));
      expect(response.headers()["content-type"], path).toContain("application/json");
      const body = await response.text();
      expect(body, path).not.toMatch(/exception|trace|\.php|vendor|SQLSTATE|select /i);
      expect(body.length, path).toBeLessThan(500);
    }
  });

  test("API responses forbid rendering, framing and type sniffing", async ({ request }) => {
    const headers = (await request.get(api("/api/v1/en/articles"))).headers();
    expect(headers["content-security-policy"]).toContain("default-src 'none'");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
  });

  test("debugging and tooling paths do not exist", async ({ request }) => {
    for (const path of ["/.env", "/telescope", "/horizon", "/_ignition/health-check", "/phpinfo.php", "/storage/../.env", "/up"]) {
      expect((await request.get(api(path))).status(), path).toBe(404);
    }
    expect((await request.fetch(api("/api/v1/en/articles"), { method: "TRACE" })).status()).toBe(405);
  });
});

test.describe("API9 Improper inventory management", () => {
  test("only the documented version exists", async ({ request }) => {
    for (const path of ["/api/v0/en/articles", "/api/v2/en/articles", "/api/en/articles", "/api/articles"]) {
      expect((await request.get(api(path))).status(), path).toBe(404);
    }
  });

  test("the server publishes no API documentation of its own: openapi.json in the repository is the inventory", async ({ request }) => {
    for (const path of ["/docs/api", "/docs/api.json", "/openapi.json", "/api/docs", "/swagger"]) {
      expect((await request.get(api(path))).status(), path).toBe(404);
    }
  });
});

// API10 Unsafe consumption of APIs: the backend consumes no third-party API. The
// site consumes only this API, and treats its answers as untrusted: unknown fields
// and languages are ignored, a bad address or answer is an error page, and article
// HTML arrives already sanitized (frontend/src/lib/content-api.test.ts).
