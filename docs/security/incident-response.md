# Security alerts and what to do

What raises a security alert, where it arrives, and the first steps for each one. The alerts cost nothing: a Cloudflare Worker (free) mails them to the project mailbox through Email Routing.

## How alerts work

```mermaid
flowchart LR
  B[Backend] -->|security events in its log| S[security_alerts.py<br/>every 5 min, on each server]
  S -->|POST, shared secret| W[Alert Worker<br/>workers.dev]
  CF[Cloudflare WAF events] -->|hourly GraphQL query| W
  W -->|Email Routing| M[Project mailbox]
```

- **The backend** writes a security event to its log (`App\Support\SecurityLog`) when the admin sign-in refuses an address or locks an account, and once a minute at most when 4xx or 429 answers pass a threshold (`config/security.php`: 100 4xx or 20 429 a minute).
- **On each server**, [`security_alerts.py`](../../deploy/monitoring/security_alerts.py) reads those events every 5 minutes and posts a summary to the Worker. At most one email every 30 minutes; events in between go in the next one.
- **The Worker** ([`deploy/alerts`](../../deploy/alerts)) mails what the servers post, and every hour counts the requests Cloudflare stopped; above 300 in an hour, it mails that too. If its own check fails, it says so by email.
- Events carry no personal data: an account appears as the start of a hash of its email, and no IP address is logged.
- The attack simulation checks that each attack leaves its event (`security/bas`, scenario `detection`).

Uptime is watched separately, by UptimeRobot ([`deploy/README.md`](../../deploy/README.md)).

## When an alert arrives

First, is the site still up? Open it, or check UptimeRobot. Then:

| Alert | What it usually is | What to do |
|---|---|---|
| An admin account was locked | Someone guessing the password, or the administrator mistyping | If it was not you: the lock lasts 15 minutes and two-factor stops a guessed password anyway. Make sure the password is not used elsewhere. If it repeats, look for the source in Cloudflare's Security > Events and block it with a WAF rule. |
| Sign-in attempts refused (more than 5 a minute from one address) | A password guessing script | Nothing urgent: the address limit and the account lock are doing their job. Repeated alerts from one address: block it in the WAF. |
| A burst of 4xx | A scanner probing for paths (`/.env`, `/wp-admin`) | Usually harmless. Check in Security > Events that the WAF blocks the rest. |
| A burst of 429 | Someone hammering the API | The rate limit holds. If the site slows down, add a Cloudflare rate limiting rule for the API. |
| WAF: requests stopped | A bot wave or a scan, stopped at the edge | Nothing to do unless the site is affected. Check Security > Events for the source. |
| WAF check failed | The Worker could not read the WAF events (token expired or revoked) | Create a new read-only token and publish the Worker again (`deploy/alerts/deploy_worker.py`). |

On the server, the events of the last hour:

```sh
sudo docker logs --since 1h underplot-backend-1 2>&1 | grep 'Security event'
sudo systemctl status underplot-security-alerts.timer   # last run, and any failure
for key in identity privilege ssh docker secrets; do sudo ausearch -k "$key" -ts today; done   # audit records
```

## If something got in

Signs: an account or change you did not make in the panel, unknown content, an audit record (`ausearch`) you cannot explain.

1. **Contain.** Rotate what may be known: the administrator's password and two-factor, `REVALIDATE_SECRET`, the tunnel token ([`deploy/README.md`](../../deploy/README.md)), the deploy key. If the server itself is in doubt, stop the stack (`docker compose down`); the site goes offline but nothing more leaks.
2. **Keep the evidence** before changing more: the backend log (`docker logs`), `/var/log/audit/`, `/var/log/auth.log`, and Cloudflare's Security > Events.
3. **Restore** from a clean state: a new server from the setup scripts, the last good backup (`deploy/app/restore_check.py`), and a deploy of a known commit.
4. **Record it** as a draft security advisory, as [`testing-scope.md`](testing-scope.md) says for findings, with a test that fails while the cause exists.
