# Traceability: rules and the tests that check them

Each rule the site promises, and the tests that would fail if it broke. Use it to see what a change puts at risk, to find where a rule is checked, and to spot rules that nothing checks.

Tests live in three places:

- **End-to-end** ([`e2e/`](../e2e/README.md)): Playwright against the running stack, through the browser or HTTP. Paths below are under `e2e/tests/`. `security/owasp-api.spec.ts` goes through the OWASP API Security Top 10 one risk at a time.
- **Frontend** (`frontend/src/`): Vitest, one component or module at a time. Paths below are under `frontend/src/`.
- **Backend** (`backend/tests/`): PHPUnit, against the Laravel app and a real PostgreSQL database. Paths below are under `backend/tests/`.

A rule is usually checked at more than one level: the unit test pins the logic and its edge cases, and the end-to-end test shows the parts work together.

The [threat model](security/threat-model.md) uses these IDs as the proof of each mitigation.

**Keeping it current:** a pull request that adds a rule or a test for one updates this page in the same change. A rule with no test goes under [Not covered by tests](#not-covered-by-tests), with the reason.

## Contents

- [Languages](#languages)
- [Content and publishing](#content-and-publishing)
- [Reading the site](#reading-the-site)
- [Public API](#public-api)
- [Search engines and AI crawlers](#search-engines-and-ai-crawlers)
- [Privacy](#privacy)
- [Security](#security)
- [Administration panel](#administration-panel)
- [Accessibility](#accessibility)
- [Theme](#theme)
- [Look](#look)
- [Not covered by tests](#not-covered-by-tests)

## Languages

| ID | Rule | Tests |
|---|---|---|
| LANG-1 | A page without a language prefix goes to the reader's language. The `locale` cookie comes first, then the browser's `Accept-Language` in order of preference. Any Portuguese goes to `pt-br`, any Spanish to `es`, anything else to `en`. | E2E: `ui/locale-detection.spec.ts` (the `Accept-Language` matrix, "the reader's choice"). Frontend: `i18n/detect.test.ts`, `proxy.test.ts` |
| LANG-2 | That redirect is temporary and varies by `Accept-Language` and `Cookie`, so caches do not share it. It keeps the path and query. A prefix in the wrong case gets a permanent redirect. | E2E: `ui/locale-detection.spec.ts` ("paths"). Frontend: `proxy.test.ts` |
| LANG-3 | Every page is served in its URL's language, with that `lang` on the document, in all three languages. | E2E: `ui/locale-matrix.spec.ts`, `ui/seo.spec.ts`. Frontend: `i18n/messages.test.ts` (same keys, no empty text), `content/pages/pages.test.ts` |
| LANG-4 | The language switcher leads to the same page in each language. An article goes to its own slug in each language; a filtered list goes to the plain list. On a missing article, the switcher keeps the address the reader opened. | E2E: `ui/locale-matrix.spec.ts`, `ui/institutional.spec.ts`. Frontend: `components/layout/SiteHeader.test.tsx`, `i18n/paths.test.ts`, `i18n/article-alternates.test.ts`, `components/AddressAlternates.test.tsx` |
| LANG-5 | A choice in the switcher is remembered for a year in the `locale` cookie. It is the only cookie the site sets, readable by the site only. | E2E: `ui/locale-matrix.spec.ts` ("a choice in the switcher is remembered"), `ui/layout.spec.ts`, `ui/privacy.spec.ts`. Frontend: `components/layout/SiteHeader.test.tsx` |
| LANG-6 | An article missing in a language sends the reader to that language's list, with a notice. The notice shows only then. | E2E: `ui/locale-matrix.spec.ts` ("an article missing in a language"), `ui/locale-detection.spec.ts` ("language fallback"). Frontend: `i18n/article-alternates.test.ts` |
| LANG-7 | Text in another language than the page's is marked with its own `lang`. | E2E: `ui/accessibility.spec.ts` (3.1.2). Frontend: `components/InstitutionalPage.test.tsx`, `content/pages/pages.test.ts` |
| LANG-8 | Dates are shown in the reader's language, on Brazil's calendar day. | Frontend: `i18n/format.test.ts`, `components/InstitutionalPage.test.tsx` |

## Content and publishing

| ID | Rule | Tests |
|---|---|---|
| CONT-1 | An article has one translation per language. A slug is unique within a language, and may repeat across languages. | Backend: `Feature/Content/ContentModelTest.php`, `Feature/Admin/ArticleAuthoringTest.php` |
| CONT-2 | An article is published in all three languages at once, or not at all. An article missing a language cannot be published. | Backend: `Feature/Content/PublishingRulesTest.php`, `Feature/Admin/ArticleAuthoringTest.php` |
| CONT-3 | Publishing can be scheduled. A scheduled article appears once its time comes, and publishing again keeps the original date. | Backend: `Feature/Content/PublishingRulesTest.php`, `Feature/Api/ArticlesApiTest.php` |
| CONT-4 | A draft or scheduled article is invisible: it is not in lists, and its address is a real 404. | E2E: `ui/publishing.spec.ts` ("a draft is a real 404"). Backend: `Feature/Api/ArticlesApiTest.php`, `Feature/Api/AreasApiTest.php` |
| CONT-5 | Publishing, editing and unpublishing reach the site within seconds, without a deploy. Every affected page in every language is cleared, including old addresses after a slug change. | E2E: `ui/publishing.spec.ts`. Frontend: `app/internal/revalidate/route.test.ts`, `lib/content-tags.test.ts`. Backend: `Feature/Content/SiteCacheTest.php` |
| CONT-6 | A site that does not answer never blocks or breaks a change in the panel. | Backend: `Feature/Content/SiteCacheTest.php` ("a failing site is logged…") |
| CONT-7 | Article bodies are Markdown turned into sanitized HTML. No script, event handler or `javascript:` link survives; hostile text shows as text. | E2E: `ui/articles.spec.ts` ("hostile article content"). Backend: `Unit/MarkdownPreviewTest.php`, `Feature/Api/ArticlesApiTest.php`, `Feature/Database/SampleContentSeederTest.php` |
| CONT-8 | Images are re-encoded as WebP under a random name and scaled to at most 2400 px. Their metadata is dropped. They have alternative text in every language. Disguised files, GIFs, files over 5 MB and images over 16 megapixels are refused. | Backend: `Feature/Media/MediaLibraryTest.php`, `Feature/Admin/MediaAdminTest.php` |
| CONT-9 | Database changes can be rolled back. | Backend: `Feature/Content/ContentMigrationsTest.php` |
| CONT-10 | An article gets the next number ("Nº 003") when first published, and keeps it. Drafts take none, a number set in the panel is kept, and two articles cannot share one. Each language has its own fact sheet. The API sends both, and the site shows them in the cards and beside the article. | Backend: `Feature/Content/PublishingRulesTest.php`, `Feature/Content/ContentMigrationsTest.php`, `Feature/Admin/ArticleAuthoringTest.php`, `Feature/Api/ArticlesApiTest.php`. Frontend: `lib/content-api.test.ts`. E2E: `ui/articles.spec.ts` |

## Reading the site

| ID | Rule | Tests |
|---|---|---|
| READ-1 | The home page shows the three latest articles, and links to the list and the newsletter. | E2E: `ui/articles.spec.ts` ("the home page shows the latest articles"), `ui/newsletter.spec.ts` |
| READ-2 | The list shows published articles, newest first, 12 per page, and filters by area. | E2E: `ui/articles.spec.ts`. Backend: `Feature/Api/ArticlesApiTest.php`, `Feature/Api/AreasApiTest.php` |
| READ-3 | An article page shows its formatted body and publication date. | E2E: `ui/articles.spec.ts`. Frontend: `lib/content-api.test.ts` |
| READ-4 | A missing article answers with a real 404 status and a message in the page's language. A link inside the site shows the message in place, without reloading. | E2E: `ui/publishing.spec.ts`, `ui/articles.spec.ts`. Frontend: `components/NotFoundMessage.test.tsx`, `app/global-not-found.test.tsx` |
| READ-5 | The institutional pages (about, privacy, accessibility) exist in every language. They have the same sections, and say when they are drafts. | E2E: `ui/institutional.spec.ts`. Frontend: `components/InstitutionalPage.test.tsx`, `content/pages/pages.test.ts` |
| READ-6 | An unexpected error shows a message in the page's language, with a way to try again. | Frontend: `app/[lang]/error.test.tsx`, `app/global-error.test.tsx` |
| READ-7 | On staging and the local stack, the home page tells whether the API is up, degraded or unreachable. The production site leaves it out. | E2E: `ui/home-api-status.spec.ts`. Frontend: `lib/api-status.test.ts`, `components/ApiStatus.test.tsx`, `components/SystemStatus.test.tsx` |
| READ-8 | Every page fits a phone and a desktop without sideways scrolling. | E2E: `ui/layout.spec.ts`, `ui/accessibility.spec.ts` (1.4.10) |
| READ-9 | On a first visit, page titles are typed out letter by letter. A later visit, a click or a key press shows them whole. Reduced motion skips the effect, and the titles still show without JavaScript. | E2E: `ui/typewriter.spec.ts`. Frontend: `components/typed/typewriter.test.ts`, `components/typed/Typed.test.tsx` |

## Public API

| ID | Rule | Tests |
|---|---|---|
| API-1 | Every response matches the committed `openapi.json`, and the document matches the code. A field missing from the document fails the tests. | E2E: `api/contract.spec.ts`. Backend: `Feature/Api/ApiContractTest.php`, `Feature/Api/OpenApiDocumentTest.php` |
| API-2 | An unknown language or a malformed or unknown slug is a JSON 404. A bad query parameter is a 422. A page past the last one is an empty list. | E2E: `api/contract.spec.ts`. Backend: `Feature/Api/ArticlesApiTest.php`, `Feature/Api/AreasApiTest.php` |
| API-3 | Each visitor gets 60 requests a minute; over that, a 429. Behind the proxy, a visitor is told apart by the proxy's header, and only when that header is configured and valid. The health check is not limited. | Backend: `Feature/Api/RateLimitAndCacheTest.php` |
| API-4 | Responses carry an ETag; an unchanged one is a 304 with no body. | E2E: `api/contract.spec.ts`. Backend: `Feature/Api/RateLimitAndCacheTest.php` |
| API-5 | The health check answers 200 when the database is up and a generic 503 when it is not, within the connect timeout. It accepts only GET. | E2E: `api/health.spec.ts`. Backend: `Feature/Api/HealthCheckTest.php`, `Feature/Api/HealthCheckConnectAttemptsTest.php` |
| API-6 | A query cannot run longer than the statement timeout. Every public list costs the same number of queries with one item or ten. A query slower than `DB_SLOW_QUERY_MS` (250 ms by default) is logged as a warning, with its SQL and without its values. | Backend: `Feature/Database/StatementTimeoutTest.php`, `Feature/Api/ArticlesApiTest.php`, `Feature/Api/QueryCountTest.php`, `Feature/Database/SlowQueryLogTest.php` |

## Search engines and AI crawlers

| ID | Rule | Tests |
|---|---|---|
| SEO-1 | Each page has its title, description, canonical address and share tags. | E2E: `ui/seo.spec.ts`, `ui/institutional.spec.ts`. Frontend: `seo/seo.test.ts` |
| SEO-2 | `hreflang` lists each language the page exists in, plus `x-default`. A partly translated article lists only its languages. | E2E: `ui/seo.spec.ts`. Frontend: `seo/seo.test.ts` |
| SEO-3 | One sitemap per language, listing that language's pages and articles. | E2E: `ui/seo.spec.ts` |
| SEO-4 | Crawlers and link previews get the metadata in `<head>`, before the body. | E2E: `ui/seo.spec.ts` |
| SEO-5 | Missing pages are kept out of search engines. Outside production, every page is too, by tag, header and `robots.txt`. | E2E: `ui/seo.spec.ts`. Frontend: `proxy.test.ts`, `seo/seo.test.ts`, `app/robots.test.ts` |
| SEO-6 | `robots.txt` lets search crawlers in, and asks AI training crawlers and agents to stay away. | E2E: `ui/seo.spec.ts`. Frontend: `app/robots.test.ts` |
| SEO-7 | One RSS feed per language (`/{language}/feed.xml`): the 20 newest articles, walkthroughs and reviews in it, newest first. Every page points to its language's feed. | E2E: `ui/feed.spec.ts`. Frontend: `lib/feed.test.ts`, `seo/seo.test.ts` |

## Privacy

| ID | Rule | Tests |
|---|---|---|
| PRIV-1 | Pages load nothing from other hosts and set no cookie, except the language choice (LANG-5). | E2E: `ui/privacy.spec.ts`, `ui/security-headers.spec.ts` ("the policy allows nothing from other hosts") |
| PRIV-2 | Page views are counted without cookies or personal data: the page and the day, on Brazil's calendar. Only people are counted: no bots or prefetches, and no missing pages. | E2E: `ui/page-views.spec.ts`. Frontend: `lib/page-views.test.ts`. Backend: `Feature/Api/PageViewTest.php` |
| PRIV-2a | Where arrivals from outside the site come from is counted as daily totals per kind, never crossed with each other or with a page: the referring site's host name ("direct" without one), the link's utm_source from a fixed list ("other" otherwise) and the country Cloudflare reports ("unknown" otherwise). Clicks inside the site are not arrivals. Nothing is stored in the browser, and no address, full URL or user agent is kept. | E2E: `ui/page-views.spec.ts`. Frontend: `lib/page-views.test.ts`, `proxy.test.ts`. Backend: `Unit/TrafficSourceTest.php`, `Feature/Api/TrafficSourceTest.php` |
| PRIV-3 | The rate limit never stores the visitor's address or a plain hash of it, and its counters are deleted when they expire. | Backend: `Feature/Api/RateLimitPrivacyTest.php` |

## Security

| ID | Rule | Tests |
|---|---|---|
| SEC-1 | Every response carries the security headers (content security policy, framing, content type sniffing, referrer, permissions, cross-origin opener). Pages work under the policy without a single violation. | E2E: `ui/security-headers.spec.ts`. Backend: `Feature/SecurityHeadersTest.php` |
| SEC-2 | Responses do not reveal the server software. Errors reveal no debug details, and do not echo the request. | E2E: `api/health.spec.ts`. Backend: `Feature/Http/RemoveServerHeadersTest.php`, `Feature/Api/HealthCheckTest.php`, `Unit/DebugModeTest.php` |
| SEC-3 | The site's internal endpoints (cache clearing, page views) need a strong shared secret. They refuse requests that came through Cloudflare, even with the secret and whatever the proxy settings, and are off without the secret. | E2E: `security/owasp-api.spec.ts` (API2, API6). Frontend: `app/internal/revalidate/route.test.ts`, `lib/page-views.test.ts`. Backend: `Feature/Api/PageViewTest.php`, `Feature/Content/SiteCacheTest.php` |
| SEC-4 | `/.well-known/security.txt` names the contact and an expiry under a year ahead. | Frontend: `app/.well-known/security.txt/route.test.ts` |
| SEC-5 | Other sites may read the public API from a browser, with GET or HEAD and without the reader's cookies. Nothing else answers cross-origin requests. | E2E: `security/owasp-api.spec.ts` (API5). Backend: `Feature/Api/CorsTest.php` |
| SEC-6 | The public API exposes no unpublished object, no internal property, no write, no undocumented version or path. Oversized or hostile input is refused quickly, without an error. | E2E: `security/owasp-api.spec.ts` (API1, API3 to API5, API7 to API9) |
| SEC-7 | No alert of medium or high risk from OWASP ZAP on the site, the admin sign-in or the API, except those accepted with a reason. | CI: `e2e/scripts/zap.mjs`, with `e2e/zap/accepted.json` |
| SEC-8 | The images the stack runs have no high or critical vulnerability that has a fix, no secret, and their Dockerfiles no misconfiguration of that severity, except those accepted with a reason, and a date when temporary. Checked on every change and every night. | CI: `e2e/scripts/trivy.mjs`, with `e2e/trivy/accepted.json` |
| SEC-9 | Simulated attacks on the running stack meet the defence meant to stop them: password guessing on the admin sign-in is refused per address and then per account, injection in any parameter gets a refusal or an ordinary page, the API answers abuse with 429, internal endpoints do not exist for the internet, and the edge refuses AI crawlers (staging). | CI: `security/bas/bas.py --target local`; staging within a test round |
| SEC-10 | A locked admin account, refused sign-in attempts, bursts of 4xx or 429 answers and an hour with many WAF blocks reach the maintainer by email within minutes, without personal data in the events. | Backend: `Feature/SecurityEventsTest.php`. Scripts: `deploy/monitoring/test_security_alerts.py`, `deploy/alerts/alerts.test.mjs`. CI: `security/bas` scenario `detection` |
| SEC-11 | Slow clients do not hold the backend: requests reach PHP once they have arrived whole, bodies are at most 1 MB, and the panel's image uploads, the only larger ones, take at most two PHP threads. | E2E: `security/slow-clients.spec.ts` |

## Administration panel

| ID | Rule | Tests |
|---|---|---|
| ADM-1 | Signing in takes the password and a two-factor code. An account without two-factor must set it up first, and the secret is stored encrypted. | Backend: `Feature/Admin/AdminAuthenticationTest.php` |
| ADM-2 | Five attempts a minute per address. An account is locked after ten failures, from any address, and the lock does not reveal whether an account exists. | Backend: `Feature/Admin/AdminAuthenticationTest.php` |
| ADM-3 | Sessions expire when idle and when the browser closes; there is no "remember me". There is no sign-up and no password reset. | Backend: `Feature/Admin/AdminAuthenticationTest.php`, `Feature/Admin/AdminAccessTest.php` |
| ADM-4 | Outside production, every panel page names its environment. | Backend: `Feature/Admin/AdminAccessTest.php` |
| ADM-5 | The panel loads nothing from other hosts. | E2E: `ui/security-headers.spec.ts`. Backend: `Feature/SecurityHeadersTest.php` |

## Accessibility

The target is WCAG 2.2 AA. See [`accessibility.md`](accessibility.md) for the method.

| ID | Rule | Tests |
|---|---|---|
| A11Y-1 | No serious or critical axe violation on any main page, in every language, in both themes, on phone and desktop. | E2E: `ui/axe.spec.ts`. Frontend: the component tests named "has no accessibility violations" |
| A11Y-2 | One `h1` per page, and no skipped heading levels. | E2E: `ui/accessibility.spec.ts` (1.3.1). Backend: `Unit/MarkdownPreviewTest.php` (an article body that starts at `h1` moves down) |
| A11Y-3 | Everything works from the keyboard, in reading order, starting with a skip link, with a visible focus indicator. | E2E: `ui/layout.spec.ts` ("keyboard"), `ui/accessibility.spec.ts` (2.4.7), `ui/theme.spec.ts`, `ui/newsletter.spec.ts` |
| A11Y-4 | Targets are at least 24 by 24 px. Text survives the spacing overrides. Reduced motion is respected. | E2E: `ui/accessibility.spec.ts` (2.5.8, 1.4.12, 2.3.3) |
| A11Y-5 | Colors meet contrast in both themes. | Frontend: `styles/tokens.test.ts` |

## Theme

| ID | Rule | Tests |
|---|---|---|
| THEME-1 | The theme follows the system until the reader chooses light or dark. The choice is remembered, and automatic is restored on request. | E2E: `ui/theme.spec.ts`. Frontend: `theme/theme.test.ts`, `theme/ThemeSwitcher.test.tsx` |
| THEME-2 | A saved theme applies before the page shows, with no flash, even if the site's scripts never load. | E2E: `ui/theme.spec.ts`. Frontend: `theme/theme.test.ts` |

## Look

| ID | Rule | Tests |
|---|---|---|
| LOOK-1 | The main pages look as they did, at desktop and phone widths and in both themes, unless the change means them to. | E2E: `visual/pages.spec.ts` |

## Not covered by tests

| Rule | Why | How it is checked instead |
|---|---|---|
| AI training crawlers are blocked at Cloudflare, not just asked to stay away. | It is Cloudflare configuration, out of reach of the local stack. | `deploy/cloudflare/configure.py` sets it, and is the only way it changes. |
| HTTPS everywhere, with HSTS for a year. | Cloudflare configuration. | Same script; visible in any response from the live site. |
| Deploys accept only commits on `main`. | It runs on the servers. | `deploy/app/deploy.sh` checks it before anything else. |
| Rate limit, 429 response through the whole stack. | The local stack raises the limit so the end-to-end suite can run. | Backend: `Feature/Api/RateLimitAndCacheTest.php`, `Feature/Api/ApiContractTest.php`. |
