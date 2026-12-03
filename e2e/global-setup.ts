import { API_URL, BASE_URL } from "./playwright.config";
import { artisan, canReachBackend } from "./support/backend";
import { contentFingerprint, removeLeftovers } from "./support/test-data";

/**
 * Stop early, with a clear message, when the site or the API is not running
 * at all, instead of letting every test time out on its own. Then seed the content
 * and, against the local stack, return a teardown that fails the run if a test
 * left content behind (see support/test-data.ts).
 */
export default async function globalSetup() {
  const targets = [
    { name: "site", url: BASE_URL, variable: "E2E_BASE_URL" },
    { name: "API", url: `${API_URL}/api/health`, variable: "E2E_API_URL" },
  ];

  for (const { name, url, variable } of targets) {
    try {
      // Any HTTP answer will do (a 503 still means the API is running).
      await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(10_000) });
    } catch {
      throw new Error(
        [
          `The ${name} is not reachable at ${url}.`,
          "Start the stack first, from the repository root: docker compose up --build",
          `Or point the tests elsewhere with ${variable}.`,
        ].join("\n"),
      );
    }
  }

  if (!canReachBackend) return;

  seedContent();
  const removed = removeLeftovers();
  if (removed > 0) console.log(`Removed ${removed} test article(s) left by an interrupted run.`);
  const before = contentFingerprint();

  return async () => {
    const after = contentFingerprint();
    if (after !== before) {
      throw new Error(
        [
          "The tests changed the site's content: a test left data behind or edited the seeded content.",
          `Before: ${before}`,
          `After:  ${after}`,
          "Tests must create their own content with testSlug() and delete it (support/test-data.ts).",
        ].join("\n"),
      );
    }
  };
}

/** Sample articles and the test probes (XSS, partial translation). Safe to run again. */
function seedContent() {
  for (const seeder of ["SampleContentSeeder", "XssProbeSeeder", "PartialTranslationSeeder"]) {
    artisan("db:seed", `--class=${seeder}`, "--force", "--no-interaction");
  }
}
