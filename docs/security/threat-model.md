# Threat model

What could go wrong with Underplot Society, what stops it, and what is left. This model is built with STRIDE, element by element. Each mitigation points to its proof, a test or a script, where one exists. Rule IDs such as `SEC-1` refer to [`docs/traceability.md`](../traceability.md).

- **Review:** after any change to the architecture, a new entry point, or a security incident, and at least once a year.
- **Last review:** December 2026.
- **Testing these threats:** what tests may target, and how, is in [testing-scope.md](testing-scope.md).

## Contents

- [The system](#the-system)
- [Assets](#assets)
- [Adversaries](#adversaries)
- [Threats by element](#threats-by-element)
- [Residual risks](#residual-risks)
- [Assumptions](#assumptions)

## The system

A multilingual publication: a Next.js site and a Laravel API with an admin panel, on PostgreSQL. Each environment (staging and production) runs on its own free 1 GB VM. Every request reaches it through Cloudflare and an outbound tunnel. See [`deploy/README.md`](../../deploy/README.md) for how it is built.

```mermaid
flowchart LR
  subgraph Internet
    R[Reader]
    A[Administrator]
    B[Bots and crawlers]
  end
  subgraph Cloudflare["Cloudflare (TLS, WAF, bot rules)"]
    E[Edge]
  end
  subgraph VM["Server (no HTTP port open)"]
    T[cloudflared]
    S[Site: Next.js :3000]
    P[API and panel: Laravel :8000]
    D[(PostgreSQL)]
    M[(Media volume)]
  end
  subgraph GitHub
    G[Repository and Actions]
    C[Container registry]
    K[(Private backup repository)]
  end
  R & B -->|HTTPS| E
  A -->|HTTPS, admin host| E
  E -->|tunnel| T
  T --> S & P
  S -->|internal HTTP + secret| P
  P -->|internal HTTP + secret| S
  P --> D & M
  G -->|SSH, deploy gate| VM
  VM -->|pulls images| C
  VM -->|encrypted dumps| K
```

**Trust boundaries:**

| Boundary | Crossed by | What is checked there |
|---|---|---|
| Internet → Cloudflare | Every visitor | TLS 1.2+, HSTS, WAF, bot rules, AI crawler block |
| Cloudflare → server | The tunnel, outbound from the server | Only the routed hostnames reach the server, and nothing reaches its IP address |
| Site ↔ API (inside the server) | Content fetches, cache clearing, page views | Shared secret of at least 32 characters, compared in constant time; refused if it came through Cloudflare |
| Browser → admin panel | The administrator | Password and two-factor code, lockout, short sessions, separate hostname |
| GitHub → server | Deploys | A restricted SSH key, the deploy gate, a commit on `main` only, approval for production |
| Server → GitHub | Image pulls, backups | Images by commit SHA; backups encrypted on the server with a public key |

## Assets

| Asset | Why it matters |
|---|---|
| Published content and its integrity | The site's reason to exist. Defacement or forged articles damage the name. |
| Unpublished drafts | Not yet meant to be read. |
| The administrator account | Controls all content. |
| Secrets: tunnel token, revalidation secret, deploy keys, backup key, cloud API tokens | Each one opens part of the system. |
| Database and backups | All content and the administrator's account. |
| Availability of the site | Readers and search ranking. |
| Readers' privacy | The site promises no tracking, no third-party requests and a single cookie. |
| The build and deploy pipeline | Whoever controls it controls what runs in production. |

## Adversaries

| Who | Wants | Can |
|---|---|---|
| Automated scanners and bots | Known vulnerable paths, weak logins, anything exposed | Send large volumes of generic requests |
| AI training crawlers | The content, for training | Ignore `robots.txt`; fake their User-Agent |
| Opportunistic attacker | Deface, inject scripts, take over the panel | Craft requests and payloads; reuse leaked passwords |
| Malicious contributor or dependency | Run code in CI or production | Open pull requests; publish a compromised package |
| Someone holding a stolen secret | Use what it opens | Depends on the secret, see [Residual risks](#residual-risks) |

Out of scope: an attacker inside Cloudflare, Oracle Cloud or GitHub, and physical access to the maintainer's devices.

## Threats by element

STRIDE: **S**poofing, **T**ampering, **R**epudiation, **I**nformation disclosure, **D**enial of service, **E**levation of privilege.

### Edge and network

| ID | STRIDE | Threat | Mitigation | Proof |
|---|---|---|---|---|
| T-01 | I, T | Traffic read or changed in transit | TLS everywhere, Full (strict) to the origin, HSTS for a year with subdomains | `configure.py`; header visible on every response |
| T-02 | S, E | Requests sent straight to the server's IP, skipping the WAF | No HTTP port open; the tunnel is outbound only; the IP is never published in DNS | [`deploy/README.md`](../../deploy/README.md) "Checking it" |
| T-03 | D | Floods that exhaust a 1 GB server | Cloudflare in front; API rate limit per visitor; requests received whole before they take a PHP thread; statement timeout in the database; memory limits per container | `API-3`, `API-6`, `SEC-11` |
| T-04 | I | Probes for `.env`, `.git`, admin tools | WAF custom rule blocks them at the edge; nothing of the kind exists on the server | `deploy/README.md` "Checking it" (`/.env` gets 403) |
| T-05 | I | AI training crawlers take the content | `robots.txt`, Cloudflare's AI crawler categories, and a WAF rule by User-Agent | `SEO-6`; `deploy/cloudflare/check_ai_block.py` |
| T-06 | S, E | Someone takes over the server through SSH or another listening service | SSH by key only, for two users, no forwarding, every key logged; nothing else listens on the internet; audit rules on accounts, SSH and secrets | [`server-hardening.md`](server-hardening.md) |
| T-07 | E, D | A process that escaped the app goes further on the server: another container, the kernel, endless forking | Non-root users, no capabilities, `no-new-privileges`, memory and process limits per container; kernel settings from Lynis | [`server-hardening.md`](server-hardening.md) |

### Public site (Next.js)

| ID | STRIDE | Threat | Mitigation | Proof |
|---|---|---|---|---|
| T-10 | T, E | Script injection through article content | Markdown rendered by the backend, sanitized by an allow-list; React escapes everything else; CSP allows scripts from the site only | `CONT-7`, `SEC-1` |
| T-11 | I | The page leaks readers' data to other hosts | CSP allows no other host; no analytics or third-party assets; one cookie (language) | `PRIV-1`, `LANG-5` |
| T-12 | S | Clickjacking: the site framed by another | `frame-ancestors 'none'` and `X-Frame-Options` | `SEC-1` |
| T-13 | I | Drafts reachable by guessing their address | The site reads only published content from the API; a draft's address is a real 404 | `CONT-4` |
| T-14 | T | Cache poisoning: a wrong page cached for everyone | The language redirect is `private, no-store` and varies by language and cookie; cached content is keyed by language and slug | `LANG-2` |
| T-15 | E, T | Calling the site's cache-clearing endpoint from the internet | Refused when it came through Cloudflare; needs the shared secret; accepts only known tag shapes | `SEC-3`; `app/internal/revalidate/route.test.ts` |

### Public API (Laravel)

| ID | STRIDE | Threat | Mitigation | Proof |
|---|---|---|---|---|
| T-20 | I | Reading unpublished content through the API | Every query filters by status and date; slugs and areas are per language; objects are reached by slug, never by id | `CONT-4`, `API-2`, `SEC-6` |
| T-21 | I | Responses carry fields not meant to be public | Responses are checked against `openapi.json`, with no extra fields allowed | `API-1` |
| T-22 | T, E | SQL injection through query parameters | Query builder with bound parameters; every parameter validated, 422 otherwise | `API-2`, `SEC-6`, `SEC-9` |
| T-23 | I | Errors reveal stack traces, versions or paths | Debug mode only in local; generic error bodies; server headers stripped | `SEC-2` |
| T-24 | D | Expensive requests (huge pages, deep pagination) | Page size capped; queries do not grow with the page; statement timeout; rate limit | `API-3`, `API-6` |
| T-25 | S, I | Forged page views, or reading them | Internal endpoint: secret, refused through Cloudflare whatever the proxy settings (fails closed), not in the public documentation | `PRIV-2`, `SEC-3` |
| T-25a | T, I | Junk or hostile values in an arrival's source (referrer, utm_source, country), or a source that singles out a reader | Sent only by the site's server through the internal endpoint; unknown fields and oversized values refused (422, no body); normalized on the server to a host name, a listed campaign or a two-letter country; daily totals per kind, never crossed with each other or with a page; the country header comes from Cloudflare, the only way in (no open HTTP port); shown in the panel as text | `PRIV-2a` |
| T-26 | T, I | A browser on another site uses the API with the reader's credentials, or writes to it | CORS allows only GET and HEAD on the public API, without credentials; internal endpoints and the panel answer no cross-origin request | `SEC-5` |

### Admin panel

| ID | STRIDE | Threat | Mitigation | Proof |
|---|---|---|---|---|
| T-30 | S | Password guessing or credential stuffing | Two-factor required; 5 attempts a minute per address; account locked after 10 failures from anywhere; an alert on each lock | `ADM-1`, `ADM-2`, `SEC-9`, `SEC-10` |
| T-31 | I | Finding out which accounts exist | The lock and the errors look the same for any email | `ADM-2` |
| T-32 | S | Session theft | `__Host-` cookie, `Secure`, `HttpOnly`, `SameSite=Strict`; sessions end when idle or when the browser closes; no "remember me" | `ADM-3` |
| T-33 | E | Self sign-up or password reset abused | Neither exists; the account is created on the server only | `ADM-3` |
| T-34 | T | Cross-site request forgery | `SameSite=Strict` cookie and the framework's CSRF tokens | Framework default; planned: Sprint 16 |
| T-35 | T, E | A hostile upload: a script disguised as an image, a decompression bomb | Images re-encoded to WebP under a random name; type, size and pixel limits checked before decoding | `CONT-8` |
| T-36 | R | An action in the panel cannot be traced to its author | Single administrator. Planned: alerts on lockouts and sign-ins (Sprint 17) | — |

### Database and backups

| ID | STRIDE | Threat | Mitigation | Proof |
|---|---|---|---|---|
| T-40 | I | Database reached from outside | No published port; reachable only from the containers | `deploy/app/compose.yaml` |
| T-41 | I | Backups read by someone with access to the repository or the server | Encrypted with age on the server, which holds only the public key | `deploy/app/backup.sh` |
| T-42 | D | Data lost with the server or the cloud account | Daily off-site backups; a restore check | `deploy/app/restore_check.py` |

### Build and deploy pipeline

| ID | STRIDE | Threat | Mitigation | Proof |
|---|---|---|---|---|
| T-50 | T, E | Unreviewed code reaches `main` | Ruleset on `main`: pull request, required checks and code scanning, no force push, no deletion, no bypass | GitHub ruleset "Protect main" |
| T-51 | T, E | A compromised dependency | Lock files; versions adopted at least 14 days after release, except security fixes; audits in CI; Dependabot; CodeQL and Semgrep; Trivy on every image, nightly too | CI "Dependency audit", "Code scanning"; `SEC-8` |
| T-52 | T, E | A compromised GitHub Action | Actions pinned by commit SHA; workflows read-only by default; write access only where publishing needs it | `.github/workflows/` |
| T-53 | E | A stolen deploy key used to run anything | The key runs only the deploy gate: a 40-character SHA, one root-owned script, no shell; the commit must be on `main` | `deploy/app/deploy-gate.sh`, `deploy.sh` |
| T-54 | E | A release to production without the maintainer | The production environment needs the maintainer's approval | GitHub environment `production` |
| T-55 | I | Secrets committed to the repository | Secret scanning with push protection; secrets only in root-only files on the servers and in GitHub secrets | Repository security settings |

## Residual risks

What remains after the mitigations above, and what is planned about it.

| ID | Risk | Why it remains | Plan |
|---|---|---|---|
| RR-1 | The CSP allows inline scripts (`'unsafe-inline'`). An injection that got past the sanitizer and React could run. | Next streams page data in inline scripts; a nonce needs every page rendered per request, which gives up the static shell and its cache. | Sanitizer tests (`CONT-7`) and the ZAP scan in CI (`SEC-7`). Revisit when Next supports hashes or nonces with prerendering. |
| RR-2 | The AI crawler block matches the User-Agent, which anyone can fake. | The Free plan has no bot verification by IP and signature. | Accepted. The check proves the rule and spares legitimate visitors. |
| RR-3 | Images are pulled by tag (the commit SHA). Someone with write access to the registry could replace one. | The tag is not a digest, and there is no provenance check on the server. | Pin by digest or verify GitHub's build attestations in `deploy.sh` (candidate for Sprint 17). |
| RR-4 | One person holds the GitHub account, the production approval and the backup key. | One maintainer. | Two-factor on every account. Keep a second, offline copy of the backup key. |
| RR-5 | A remote code execution in the backend reaches both the API and the panel. | They share one Laravel process and container. | Image scanning (`SEC-8`) and container limits ([`server-hardening.md`](server-hardening.md)). Splitting them is not worth it at this size. |
| RR-6 | Detection is thresholds and counts: a slow, quiet attack under them may go unseen. | Alerts cover lockouts, refused sign-ins, bursts of 4xx and 429, and WAF spikes (`SEC-10`, [`incident-response.md`](incident-response.md)), with no central log. | Central logs and their analysis in Phase 5. |
| RR-7 | SSH is open to the internet. | GitHub's runners have no fixed address. | Keys only, no root, the deploy key restricted. Accepted. |
| RR-8 | The tunnel token on the server lets its holder run a connector for the site. | The connector needs it. | Root-only file; rotation steps in `deploy/README.md`. |
| RR-9 | The admin panel's CSP allows inline scripts and `'unsafe-eval'`. | Filament runs on Livewire and Alpine, which evaluate expressions written in the page. | The panel is on its own host, for the administrator only, behind two-factor sign-in, and its policy allows nothing from another host. Accepted; revisit if Filament supports Alpine's CSP build. |

## Assumptions

- Cloudflare, Oracle Cloud and GitHub work as documented and are not themselves compromised.
- Every account that controls the project (GitHub, Cloudflare, Oracle Cloud, the domain registrar, email) has two-factor authentication.
- The backup private key is kept offline and is not on the servers.
- Content is written by the administrator only. There are no reader accounts or comments.
