# Underplot Society

*Beneath the Surface.*

Underplot Society is a weekly, trilingual (English, Brazilian Portuguese and Latin American Spanish) publication about how games really work: the development, product, design, QA, marketing, sales and management decisions behind them, explained for curious non-specialists. Written by T.T.Ravenstone.

This repository holds the website. It is also a portfolio and a study ground for automated testing (Playwright first) and application security, built in public.

## Principles

- **No ads, no comments, no reader accounts.** The only login is the administrator's.
- **Three languages from day one.** Every article is published in EN, PT-BR and ES.
- **Accessible by default.** WCAG 2.2 AA is a release requirement, not a later improvement.
- **Zero operating cost.** Free tiers only, with a fully reproducible environment.
- **Every change is tested and gated.** Lint, tests and security checks run in CI before anything reaches `main`.

## Structure

| Path | Contents |
|---|---|
| `backend/` | Laravel API and admin panel (PostgreSQL) |
| `frontend/` | Next.js (TypeScript) public site |
| `e2e/` | End-to-end browser tests (Playwright) against the running stack |
| `deploy/` | Server setup, Cloudflare Tunnel and Cloudflare configuration for staging ([how to rebuild](deploy/README.md)) |
| `docs/` | Architecture Decision Records and project documentation |

## Architecture decisions

Decisions are recorded as ADRs in [`docs/adr/`](docs/adr/).

| ADR | Decision |
|---|---|
| [001](docs/adr/001-decoupled-laravel-nextjs.md) | Decoupled Laravel API and Next.js frontend |
| [002](docs/adr/002-monorepo.md) | Monorepo |
| [003](docs/adr/003-identity-and-name.md) | Identity and name |
| [004](docs/adr/004-zero-operating-cost.md) | Zero operating cost |
| [005](docs/adr/005-hosting.md) | Hosting on an Oracle Cloud free VM behind Cloudflare |

## Workflow

### Branches

Trunk-based, simplified. `main` is the trunk and must always be in a releasable state. All work happens on short-lived branches created from `main`, merged back within a day or two and then deleted. There are no long-lived `develop` or `release` branches.

Branch names follow `<type>/<short-description>`, in lowercase kebab-case, using the same types as commits:

```
feat/health-check
fix/language-fallback
docs/commit-and-branch-conventions
```

### Pull requests

Every change reaches `main` through a pull request, even with a single maintainer. The pull request is where the diff is read before merging, where CI runs its gates, and where the reason for a change is recorded.

- Pull requests are **squash merged**, so each one becomes a single commit on `main`.
- The pull request title becomes that commit message, so it must follow the commit convention below.
- A pull request is merged only with all CI checks green (see below).

### Continuous integration

Every pull request and every push to `main` runs [`.github/workflows/ci.yml`](.github/workflows/ci.yml). All four jobs are required to merge:

| Job | Checks |
|---|---|
| Backend | Code style (Pint), static analysis (Larastan, level 8), PHP tests against PostgreSQL |
| Frontend | ESLint, TypeScript, unit and component tests (including accessibility checks), production build |
| Dependency audit | `composer audit` and `npm audit` on every lock file. High and critical advisories fail the job. For npm, a specific advisory can be tolerated in [`.github/npm-audit-allowlist.json`](.github/npm-audit-allowlist.json), with the reason and a review date; past that date the job fails again. |
| End-to-end | Starts the full stack with Docker Compose, then runs the Playwright browser and API tests, including the database-down case. Runs only when Backend and Frontend pass. |

The Playwright reports and failure traces are attached to each run as the `playwright-report` artifact. Third-party actions are pinned to a full commit hash.

### Security scanning

| Tool | Covers | Runs |
|---|---|---|
| [CodeQL](.github/workflows/code-scanning.yml) | TypeScript and the GitHub Actions workflows | Every pull request, every push to `main`, weekly |
| [Semgrep](.github/workflows/code-scanning.yml) (Community Edition, PHP rules) | The Laravel backend, which CodeQL does not support | Same as CodeQL |
| [Dependabot](.github/dependabot.yml) | Composer, npm, GitHub Actions and Docker images | Security alerts and fixes as advisories appear; version updates weekly |

Findings appear under the repository's Security tab and on the pull request diff. A pull request with a high or critical security finding, or an error-level finding, cannot be merged.

Dependabot waits 14 days after a release before proposing a version update, so a broken or compromised release has time to be caught upstream. Security updates are not delayed.

What the site defends against, how, and what risk remains is in the [threat model](docs/security/threat-model.md). Security tests follow the [scope and rules of engagement](docs/security/testing-scope.md): attacks only against the local stack and staging. The latest round is in the [penetration test report](docs/security/pentest-report.md).

### Commits

Commit messages follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/):

```
<type>(<optional scope>): <description>

[optional body]

[optional footer]
```

| Type | Use for |
|---|---|
| `feat` | A new feature |
| `fix` | A bug fix |
| `docs` | Documentation only |
| `test` | Adding or changing tests |
| `refactor` | Code change that neither fixes a bug nor adds a feature |
| `perf` | Performance improvement |
| `style` | Formatting only, no change in behaviour |
| `build` | Build system, Docker or dependencies |
| `ci` | CI configuration |
| `chore` | Maintenance that fits no other type |
| `revert` | Reverting a previous commit |

Scopes are optional and name the part of the repository affected: `backend`, `frontend`, `docs`, `ci`, `deps`.

- The description is in English, in the imperative mood ("add", not "added"), lowercase, with no final period, and the whole first line stays within 72 characters.
- The body, when needed, explains *why* the change was made, not *what* the diff already shows.
- A breaking change adds `!` after the type or scope and a `BREAKING CHANGE:` footer describing it.

Examples:

```
feat(backend): add health check endpoint
fix(frontend): fall back to English when a translation is missing
docs: add commit and branch conventions
ci: run Playwright smoke tests on pull requests
feat(backend)!: rename article slug field

BREAKING CHANGE: the API now returns `slug` instead of `path`.
```

## Running locally

Requires Docker. One-time setup, at the repository root:

```sh
cp .env.example .env
```

Fill in the two required values in `.env`: `APP_KEY` (generate with `echo "base64:$(openssl rand -base64 32)"`) and `DB_PASSWORD`. Then:

```sh
docker compose up --build
```

This starts PostgreSQL, runs the database migrations, and starts the API and the site:

| Service | URL |
|---|---|
| Site | http://127.0.0.1:3000 |
| API health check | http://127.0.0.1:8000/api/health |

All ports are bound to `127.0.0.1`. Every container runs as a non-root user, with all Linux capabilities dropped and privilege escalation disabled.

> On Windows, run Docker Compose from PowerShell or Command Prompt. From Git Bash, the build can fail with an `additional privileges requested` error caused by its path translation.

To work on one side without containers, see [`backend/README.md`](backend/README.md) and [`frontend/README.md`](frontend/README.md).

With the stack running, the end-to-end tests live in [`e2e/`](e2e/README.md).

## Status

Early development. The stack runs locally with one command: the API exposes a health check, and the site home page shows the API status in English, Brazilian Portuguese and Spanish.
