# End-to-end tests

Browser and API tests with [Playwright](https://playwright.dev), run against the full stack. Which rule each test checks, at every level (end-to-end, frontend, backend), is in [`docs/traceability.md`](../docs/traceability.md).

## Running

Start the stack first, at the repository root:

```sh
docker compose up --build
```

Then, from this directory:

```sh
npm install
npx playwright install chromium
npm test
```

The site is expected at `http://127.0.0.1:3000` and the API at `http://127.0.0.1:8000`; set `E2E_BASE_URL` and `E2E_API_URL` to test other addresses.

### Smoke and regression

Tests tagged `@smoke` cover the critical path: the API's health, the home page, the article list and an article, the language and theme switchers, the institutional navigation, a missing article's 404 and the security headers. They run in a few seconds.

```sh
npm run test:smoke        # only @smoke
npm run test:regression   # everything else
npm test                  # both
npm run test:quarantine   # only @quarantine (see Flaky tests)
npm run test:visual       # only the visual regression (see Visual regression)
```

CI runs the smoke tests first and the regression only if they pass, so a broken critical path fails the job in about a minute. The whole CI pipeline also runs every night on `main` (03:00 in Brasília), with the full regression and the dependency audits; GitHub emails the maintainer when it fails, and the run can be started by hand from **Actions → CI → Run workflow**. To add a test to the smoke suite, give it `{ tag: "@smoke" }`. Keep the suite small: it is for "is the site up and usable", not for every rule.

### Visual regression

`tests/visual/pages.spec.ts` takes a full-page screenshot of every main page in Portuguese, at desktop and phone widths, and of one page of each layout in the dark theme. It compares each with its reference image in `tests/visual/__screenshots__/`. Dates are masked, since the sample content is dated from the day it is seeded. Up to 0.1% of the pixels may differ.

- **It runs alone**, in its own CI step after the smoke tests: the pages must hold only the seeded content, before the regression adds its own. No other suite runs it.
- **Reference images are made on CI's Linux.** Fonts render slightly differently on another system, so the spec skips itself elsewhere.
- **Locally, in the same browser:** `npm run test:visual:docker` runs it in the official Playwright image (Ubuntu 24.04, as CI), against a fresh stack of its own (`underplot-visual`) with only the seeded content, in about a minute. Its screenshots match CI's. Add `-- --update` to write new reference images before pushing a change to the look, and `--keep` to leave that stack running for the next run. It uses the usual ports: stop the usual stack first (`docker compose stop`).
- **When the look changes on purpose** (or a new page has no reference yet) and the images were not made locally, the step fails. CI then shoots every page again and uploads the whole set as the `visual-references` artifact. Check the differences in `playwright-report-visual` (in the `playwright-report` artifact), then replace the folder with the artifact's images and commit them with the change:

  ```sh
  gh run download <run id> --name visual-references --dir tests/visual/__screenshots__
  ```

### Flaky tests

A flaky test passes or fails on the same code. Left alone, it teaches everyone to rerun until green, and then real failures get rerun too.

- **Retries happen only in CI**, once. Locally a test gets no retry, so a flaky one fails where it can be seen.
- **Every CI run reports the tests that passed only on a retry**, in the job summary (**Test stability report**). Each run also writes Playwright's JSON report to `reports/`, uploaded with the other reports. `npm run flaky-report` reads it.
- **A flaky test is fixed at once.** A fix usually means waiting for what the test means rather than for time or a quiet network. Look for a fixed wait, `networkidle`, or a check made once where the page needs a moment to settle.
- **If it cannot be fixed at once, it goes into quarantine:**
  1. Open an issue describing the failure, with a link to the CI run.
  2. Tag the test `@quarantine`, and add two annotations: the issue's URL, and a deadline at most 30 days away.

     ```ts
     test("…", {
       tag: "@quarantine",
       annotation: [
         { type: "issue", description: "https://github.com/ThomasTDS/underplot-society/issues/123" },
         { type: "until", description: "2026-12-31" },
       ],
     }, async ({ page }) => { … });
     ```

- **Quarantined tests leave both suites.** They run in their own CI step (`npm run test:quarantine`), which does not block the job. Their outcome shows in the report.
- **The report fails the job** when a quarantined test has no issue, no deadline or a deadline more than 30 days away. It also fails when the deadline has passed. By then the test is fixed and leaves quarantine, or it is deleted along with what it was meant to cover, and that decision is recorded in the issue.

`npm test` runs the Playwright projects: `api` and `security` (HTTP only, no browser), `chromium` (browser), then `page-views` alone.

Before the tests, `global-setup.ts` seeds content in the local stack through `docker compose exec`: the sample articles, an article made of script attempts (XSS probe) and one published in English and Portuguese only (language fallback). Seeding is safe to repeat. Set `E2E_SEED=0` when the tests point at another environment.

### Test data

- **Shared content is read-only.** The seeded articles are what most tests read, and no test changes them.
- **A test that changes data makes its own.** It names it with `testSlug("name")` (`support/test-data.ts`), which gives a unique slug starting with `e2e-`, and deletes it in `afterAll`.
- **Nothing is left behind.** Before the tests, `global-setup.ts` deletes anything named `e2e-` left by an interrupted run. It also records a fingerprint of the content (row counts, and each translation's slug, title, status and publication date). After the tests, the run fails if the fingerprint changed: a test changed shared content or left its own behind. Page view counters are not content: `page-views.spec.ts` compares them before and after a visit.
- **`support/backend.ts`** runs `artisan` and `tinker` in the backend container. `canReachBackend` is false with `E2E_SEED=0` or `E2E_DB_DOWN=1`, and the tests that need the backend are skipped.

## Structure

- **`pages/`:** one page object per page of the site (`HomePage`, `ArticleListPage`, `ArticlePage`, `InstitutionalPage`, `NotFoundPage`), built on `SitePage`.
  - `SitePage` holds what every page shares: header, footer, main content and skip link.
  - `components.ts` holds the parts several pages share: `SiteHeader`, `LanguageSwitcher`, `SiteFooter` and `ThemeSwitcher`.
  - `Head.ts` reads the tags search engines see: canonical, `hreflang` and meta.
- **Locators:** page objects find elements by role and accessible name, with the site's own message files as the source of the names. A redesign that keeps the page accessible should not break them. If it does, the fix goes in one page object, not in every spec.
- **`support/fixtures.ts`:** specs import `test` and `expect` from here instead of from `@playwright/test`. The `site` fixture hands out the page objects in any language: `site.home("pt-br")`, `site.articles("es")`, `site.head`.
- **`support/content.ts`:** the seeded content the tests rely on (sample articles, probes, the list of main pages to check).
- **`support/theme.ts`:** each theme's background, read from `frontend/src/styles/tokens.css`, so a new palette updates the tests with it.
- **`api/`:** request objects for the API tests (`HealthApi`, `ContentApi`), and `contract.ts`, which checks a real response against `backend/openapi.json`.
  - The status must be documented for that operation, and the body must match the documented schema.
  - The check is stricter than the document: an object may not carry fields the document does not list, so a field added to the API without documenting it fails `tests/api/contract.spec.ts`.

`axe.spec.ts` runs axe on every main page, in every language, in both themes, at phone and desktop widths. A serious or critical violation fails it. Minor ones go to the report as annotations. See [`docs/accessibility.md`](../docs/accessibility.md).

`locale-matrix.spec.ts` checks the language rules on every kind of page (home, lists, article, institutional pages, article not found), from every language to every other: the page's `lang`, where the language switcher leads (an article to its own slug in each language, a filtered list to the plain list), that a choice there is remembered, and the fallback for an article missing in a language. Detection by cookie and `Accept-Language` is in `locale-detection.spec.ts`, and `hreflang` and canonical tags in `seo.spec.ts`.

`security/owasp-api.spec.ts` goes through the [OWASP API Security Top 10 (2023)](https://owasp.org/API-Security/editions/2023/en/0x11-t10/), one group per risk. It runs in its own `security` project, against the local stack only ([`docs/security/testing-scope.md`](../docs/security/testing-scope.md)). Where a risk does not apply to a read-only API without accounts, the group says why.

### Security scan (ZAP)

`npm run zap` runs [OWASP ZAP](https://www.zaproxy.org) against the local stack, in a throwaway container (Docker is all it needs). It runs three scans:

- **site:** a passive baseline of the public site;
- **admin:** a passive baseline of the admin panel's sign-in page;
- **api:** an active scan of every operation in `backend/openapi.json`.

The reports go to `reports/zap/`. The run fails on any alert of medium or high risk unless [`zap/accepted.json`](zap/accepted.json) accepts it, with its reason. Low and informational alerts are listed, not blocking. CI runs it after the regression tests, with the findings in the job summary. `node scripts/zap.mjs --no-scan` checks the last reports again, for example after editing the accepted list.

To accept an alert, add an entry: the plugin id, the alert name and the URLs it may appear on (regular expressions), and why it is acceptable, linking the threat model's residual risk when there is one. Accept what is on purpose. Fix the rest.

The ZAP image is pinned by digest in `scripts/zap.mjs`. Dependabot does not see it there, so check for a newer release by hand, at least 14 days old, like every other dependency.

### Image scan (Trivy)

`npm run trivy` runs [Trivy](https://trivy.dev) on the images the local stack runs, the ones `compose.yaml` names, so build the stack first. It also checks the Dockerfiles. Each scan runs in a throwaway container, and the vulnerability database is kept in the `trivy-cache` Docker volume.

- **Each image:** vulnerabilities in its system packages (Alpine) and language packages, and secrets left in it.
- **The Dockerfiles:** misconfigurations, such as running as root or a missing health check.

Only high and critical findings are reported, to `reports/trivy/`. The run fails on a vulnerability that has a fixed version, a secret or a misconfiguration, unless [`trivy/accepted.json`](trivy/accepted.json) accepts it. A vulnerability with no fixed version yet is listed, not blocking. CI runs it after ZAP, every night too, with the findings in the job summary. `node scripts/trivy.mjs --no-scan` checks the last reports again.

An accepted entry gives the scan (the image, or `config`), the finding's id, and optionally its target and package, all regular expressions, with the reason. A temporary acceptance has an `until` date; after it, the finding blocks again.

The backend and frontend images run `apk upgrade` when they are built: Alpine's security fixes reach its repository days or weeks before the official base images are rebuilt with them.

The Trivy image is pinned by digest in `scripts/trivy.mjs`; check for a newer release by hand, as with ZAP.

`publishing.spec.ts` checks the rendering strategy end to end. It creates a draft through the backend's models in `tinker`, as the panel would, then publishes, edits and unpublishes it, and checks that each change shows on the site within seconds. Right after a change the site may still serve a page that was being rendered when the change arrived; it drops the change's cache tags again a few seconds later for that case, so the test reads each page until it settles. It also checks that a missing article answers with a real `404`.

The local stack raises the API's per-visitor limit (`API_RATE_LIMIT`, 1000 a minute): without the proxy header used on staging, every page the frontend renders counts as the same visitor, and the suite goes past 60 a minute.

### Tests that need the database down

Tests tagged `@db-down` are skipped by `npm test`. Run them with:

```sh
npm run test:db-down
```

The script stops the `db` container, runs only the `@db-down` tests, and starts the database again afterwards, even if the tests fail. It needs the stack started with Docker Compose.

## Core Web Vitals

```sh
npm run web-vitals -- https://staging.underplotsociety.com.br
```

`scripts/web-vitals.mjs` opens the main pages of a running site and fails if any is outside the "good" limits:

| Metric | Limit |
|---|---|
| LCP | 2.5 s or less |
| INP | 200 ms or less |
| CLS | 0.1 or less |

- **Two profiles:**
  - a phone, on slow 4G with the CPU slowed 4x, as Lighthouse does for mobile;
  - a desktop, with no throttling.
- **Each load is a first visit:** a fresh browser with an empty cache.
- **Server cache warmed first:** each page is requested once before it is measured, and that first request's time is printed.
- **INP** comes from real interactions: the theme switch and the keyboard.
- **Lab numbers:** they come from Chromium, not from real visitors.
- **Self-test:** `WEB_VITALS_SELF_TEST=1` plants a layout shift and a slow click handler. Every page must then fail, which proves the measurement works.
- **Git Bash on Windows:** set `MSYS_NO_PATHCONV=1` when passing `WEB_VITALS_PAGES=/pt-br,...`, or Git Bash rewrites the paths.

### Page weight budgets

The same run adds up what each first visit downloads, up to the moment the page settles: bytes over the wire by kind (JavaScript, CSS, fonts, images) and the number of requests. Against the local stack, each page must stay within its budget in `web-vitals/budgets.json`:

| Limit | Checked |
|---|---|
| JavaScript | bytes |
| CSS | bytes |
| Total | bytes |
| Requests | count |

- **Why weight:** unlike timings, it is the same on every run, so a change that bloats a page fails at once instead of hiding in noise.
- **Where:** only against the local stack, whose content is the seeded sample. Other sites hold other content, so their weight is printed but not checked.
- **When a page gets heavier on purpose,** rewrite the budgets from a run of the local stack and commit them with the change. Each limit leaves 15% of room above the weight measured.

  ```sh
  WEB_VITALS_UPDATE_BUDGETS=1 npm run web-vitals
  ```

### In CI

CI runs `npm run web-vitals` after the visual regression, against its own stack, and writes the timings and weights to the job summary. A page over its weight budget fails the job. Timings are reported only (`WEB_VITALS_REPORT_ONLY=1`): they move on a shared runner, and on the phone profile the pages are over the LCP limit today. Most of what they download is the background textures and, on the live site, every cover in the home carousels.

## Structure

| Path | Contents |
|---|---|
| `tests/ui/` | Browser tests (`*.spec.ts`). They describe behaviour. CSS selectors appear only where the markup itself is what is checked (no `<script>` in an article, a `noindex` meta tag). |
| `tests/api/` | API tests, using Playwright's request context. |
| `pages/` | Page objects: one class per page, holding its locators and actions. |
| `api/` | API clients: the request-level counterpart of page objects (`HealthApi`). |
| `support/` | Shared helpers. `locales.ts` reads the site's own message files, so tests check the real texts in every language. |
| `scripts/run-db-down.mjs` | Stops and restarts the database around the `@db-down` tests. |
| `scripts/zap.mjs` | Runs the ZAP scans and checks their alerts against `zap/accepted.json` (logic in `scripts/lib/zap-alerts.mjs`, tested with `npm run test:scripts`). |
| `scripts/trivy.mjs` | Runs the Trivy scans and checks their findings against `trivy/accepted.json` (logic in `scripts/lib/trivy-findings.mjs`, tested with `npm run test:scripts`). |
| `scripts/flaky-report.mjs` | Reads the JSON reports of a CI run: tests that passed only on a retry, and the quarantine rules. The logic is in `scripts/lib/flakiness.mjs`, tested with `npm run test:scripts`. |
| `global-setup.ts` | Runs once before the tests: stops with a clear message if the site or the API is not reachable, then seeds the test content, removes leftovers and records the content fingerprint that the teardown compares. |

Locators prefer what a reader perceives: roles and accessible names (`getByRole('region', { name: 'System status' })`). The API status uses its `data-status` attribute, the machine-readable value behind the visible text.

## Edge cases

### The API is down

With the site up and the backend stopped (`docker compose stop backend`), the home page reports the API as unreachable. The test fails and says why:

```
Error: The home page should report the API as operational.
If it reports 'unreachable', the backend is down: check `docker compose ps` and the backend logs.
If it reports 'degraded', the backend is up but its database is not.

expect(locator).toHaveAttribute(expected) failed

Locator:  getByRole('region', { name: 'System status' }).locator('[data-status]')
Expected: "operational"
Received: "unreachable"
```

A screenshot and a trace of the failing run are kept in `test-results/` (open the trace with `npx playwright show-trace`).

### The site is down

With nothing listening on the site or API address, no test runs. The global setup stops with:

```
Error: The site is not reachable at http://127.0.0.1:3000.
Start the stack first, from the repository root: docker compose up --build
Or point the tests elsewhere with E2E_BASE_URL.
```

### A `@db-down` test run with the database up

Running a `@db-down` test directly, without stopping the database, fails instead of passing by accident:

```
Error: Expected 503. Run this test through `npm run test:db-down`, which stops the database first.

Expected: 503
Received: 200
```
