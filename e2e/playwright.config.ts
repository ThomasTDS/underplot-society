import { defineConfig, devices } from "@playwright/test";

/** The site under test. The stack must already be running (`docker compose up`). */
export const BASE_URL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";

/** The backend API under test. */
export const API_URL = process.env.E2E_API_URL ?? "http://127.0.0.1:8000";

/**
 * Tests tagged @db-down need the database stopped. They only run through
 * `npm run test:db-down`, which stops it first and starts it again afterwards.
 */
const DB_DOWN = /@db-down/;
const PAGE_VIEWS = /page-views\.spec\.ts/;
const SURVEY = /survey\.spec\.ts/;
const dbDownRun = process.env.E2E_DB_DOWN === "1";

/**
 * Suites. Tests tagged @smoke cover the critical path (home, list, article, language,
 * theme, health, headers) and run first in CI, to fail fast. E2E_SUITE=smoke runs only
 * them; E2E_SUITE=regression runs everything else; unset runs both. Set here rather
 * than with --grep-invert, which each project's own grepInvert would override.
 *
 * Tests tagged @quarantine are flaky ones set aside while they are fixed (see the
 * README): no suite runs them but E2E_SUITE=quarantine, which CI runs without
 * blocking.
 *
 * E2E_SUITE=visual runs only the visual regression in tests/visual, and no other suite
 * runs it: its pages must hold nothing but the seeded content, so it runs alone,
 * before tests that add their own.
 */
const SMOKE = /@smoke/;
const QUARANTINE = /@quarantine/;
const suite = process.env.E2E_SUITE;
const selected = suite === "smoke" ? { grep: SMOKE } : suite === "quarantine" ? { grep: QUARANTINE } : {};
const exclude = (...patterns: RegExp[]) => {
  if (suite === "quarantine") return patterns;
  return suite === "regression" ? [...patterns, SMOKE, QUARANTINE] : [...patterns, QUARANTINE];
};

/** In CI, each run also writes reports/<run>.json, read by scripts/flaky-report.mjs. */
const reportName = dbDownRun ? "db-down" : (suite ?? "all");

export default defineConfig({
  testDir: "./tests",
  globalSetup: "./global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Retries only in CI: locally a flaky test should fail, to be seen. In CI a test
  // that passes on its retry is reported as flaky (see scripts/flaky-report.mjs).
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }], ["json", { outputFile: `reports/${reportName}.json` }]]
    : [["list"]],
  use: {
    // Titles type out on a first visit, and a test reading one mid-way would see half of
    // it. Readers who ask for less motion get them whole; tests/ui/typewriter.spec.ts
    // turns the effect back on to test it.
    reducedMotion: "reduce",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  expect: {
    // Up to 0.1% of a page's pixels may differ (antialiasing); a moved or resized
    // element changes far more.
    toHaveScreenshot: { maxDiffPixelRatio: 0.001 },
  },
  projects: dbDownRun
    ? [{ name: "api-db-down", testDir: "./tests/api", grep: DB_DOWN, grepInvert: QUARANTINE, use: { baseURL: API_URL } }]
    : suite === "visual"
    ? [
        {
          name: "visual",
          testDir: "./tests/visual",
          snapshotPathTemplate: "{testDir}/__screenshots__/{arg}{ext}",
          use: { ...devices["Desktop Chrome"], baseURL: BASE_URL },
        },
      ]
    : [
        { name: "api", testDir: "./tests/api", ...selected, grepInvert: exclude(DB_DOWN), use: { baseURL: API_URL } },
        // OWASP API Top 10 checks against the local stack (docs/security/testing-scope.md).
        { name: "security", testDir: "./tests/security", ...selected, grepInvert: exclude(DB_DOWN), use: { baseURL: API_URL } },
        {
          name: "chromium",
          testDir: "./tests/ui",
          ...selected,
          grepInvert: exclude(DB_DOWN),
          testIgnore: [PAGE_VIEWS, SURVEY],
          use: { ...devices["Desktop Chrome"], baseURL: BASE_URL },
        },
        {
          // Page view totals move whenever any test opens a page (the browser profile
          // looks like a person's), so these run alone, after everything else.
          name: "page-views",
          testDir: "./tests/ui",
          testMatch: PAGE_VIEWS,
          ...selected,
          grepInvert: exclude(),
          dependencies: ["chromium"],
          use: { ...devices["Desktop Chrome"], baseURL: BASE_URL },
        },
        {
          // A survey puts its button on every page of the site, so these run alone,
          // last: no other test sees it.
          name: "survey",
          testDir: "./tests/ui",
          testMatch: SURVEY,
          ...selected,
          grepInvert: exclude(DB_DOWN),
          dependencies: ["page-views"],
          use: { ...devices["Desktop Chrome"], baseURL: BASE_URL },
        },
      ],
});
