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
const dbDownRun = process.env.E2E_DB_DOWN === "1";

/**
 * Suites. Tests tagged @smoke cover the critical path (home, list, article, language,
 * theme, health, headers) and run first in CI, to fail fast. E2E_SUITE=smoke runs only
 * them; E2E_SUITE=regression runs everything else; unset runs both. Set here rather
 * than with --grep-invert, which each project's own grepInvert would override.
 */
const SMOKE = /@smoke/;
const suite = process.env.E2E_SUITE;
const onlySmoke = suite === "smoke" ? { grep: SMOKE } : {};
const exclude = (...patterns: RegExp[]) => (suite === "regression" ? [...patterns, SMOKE] : patterns);

export default defineConfig({
  testDir: "./tests",
  globalSetup: "./global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: dbDownRun
    ? [{ name: "api-db-down", testDir: "./tests/api", grep: DB_DOWN, use: { baseURL: API_URL } }]
    : [
        { name: "api", testDir: "./tests/api", ...onlySmoke, grepInvert: exclude(DB_DOWN), use: { baseURL: API_URL } },
        {
          name: "chromium",
          testDir: "./tests/ui",
          ...onlySmoke,
          grepInvert: exclude(DB_DOWN),
          testIgnore: PAGE_VIEWS,
          use: { ...devices["Desktop Chrome"], baseURL: BASE_URL },
        },
        {
          // Page view totals move whenever any test opens a page (the browser profile
          // looks like a person's), so these run alone, after everything else.
          name: "page-views",
          testDir: "./tests/ui",
          testMatch: PAGE_VIEWS,
          ...onlySmoke,
          grepInvert: exclude(),
          dependencies: ["chromium"],
          use: { ...devices["Desktop Chrome"], baseURL: BASE_URL },
        },
      ],
});
