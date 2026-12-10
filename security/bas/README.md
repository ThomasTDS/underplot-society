# Attack simulation (BAS)

Scripts that attack our own stack the way an attacker would, and check that each defence reacted: a breach and attack simulation. Each attack is a scenario in [`scenarios.py`](scenarios.py), run by [`bas.py`](bas.py). Only the Python standard library is used.

Every run follows [`docs/security/testing-scope.md`](../../docs/security/testing-scope.md): what may be targeted, how hard, and what to do before and after.

## Running it

```sh
python security/bas/bas.py --target local                       # every scenario, about 5 minutes
python security/bas/bas.py --target local --only injection,internal
python security/bas/bas.py --target staging --round <issue URL>  # within a test round only
python -m unittest discover -s security/bas                      # the tests of the scripts themselves
```

- **local:** the Docker stack (`docker compose up`). CI runs every scenario against it, after the ZAP and Trivy scans.
- **staging:** only within a test round. `--round` is the round's issue, opened after Oracle was notified. Requests are capped at 10 a second, from all scenarios together.
- **production** is not a target, and the script has no way to point at it.

The report goes to `security/bas/reports/` (not committed) and, in CI, to the job summary. The run fails if any defence did not react.

## Scenarios

| Scenario | The attack | The defence it checks |
|---|---|---|
| `injection` | SQL injection, cross-site scripting and path traversal payloads in every query parameter and slug of the API and the site | Each answer is a refusal or an ordinary page: no server error, no delay (a `pg_sleep` payload would take 3 seconds), nothing leaked, the payload never echoed unescaped |
| `internal` | The site's cache-clearing and article check endpoints, and the API's page view endpoint, called from the internet. Locally with the real secret; on staging with a wrong one, since the real one is never used | They do not exist for such a request (404, or 403 from the edge) |
| `ai-crawlers` | Requests that name AI training crawlers and agents in their User-Agent | Cloudflare's WAF refuses them (403) and a browser still gets the page. Staging only: there is no edge locally |
| `login` | Password guessing on the admin sign-in, for an account that does not exist (never a real one) | The address is refused after 5 attempts a minute, and the account is locked after 10 failures, even once the address may try again. Another account can still be tried. About 2 minutes: it waits out the per-address limit |
| `rate` | API requests as fast as allowed | A 429 within the limit (60 a minute on the servers, 1000 on the local stack), with `Retry-After`, then normal answers again after the wait |
| `detection` | None: it runs last and reads the backend's log | Each attack that ran left the security event that makes an alert ([`incident-response.md`](../../docs/security/incident-response.md)). Locally only; the local stack lowers the burst thresholds so the attacks cross them. On staging, the alert email is the proof |

Each scenario returns its checks, so a new attack is a new function in `scenarios.py`, added to `SCENARIOS`.

## After a round on staging

As `testing-scope.md` says: check that staging is healthy, keep the report with the round's issue, and treat any defence that did not react as a finding. Accounts targeted by `login` do not exist, so nothing needs unlocking; their counters expire within 15 minutes.
