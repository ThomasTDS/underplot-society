# Security testing: scope and rules of engagement

What security tests may target, how hard they may push, and what to do before, during and after. Every security test in this repository follows these rules, whether a script, a scanner or a manual test.

- **Last reviewed:** December 2026.
- **Threats to test:** listed in the [threat model](threat-model.md).

## Targets

| Target | What is allowed |
|---|---|
| **Local stack** (`docker compose up`, on a developer machine or a CI runner) | Anything, including exploitation, fuzzing and load. It is disposable. |
| **Staging** (`staging.underplotsociety.com.br`, `staging-admin.underplotsociety.com.br`) | Active tests at a limited rate (see [Limits](#limits)). Exploitation is allowed to prove a finding, without destroying data or the server. |
| **Production** (`underplotsociety.com.br`) | Passive checks only, at a visitor's rate: response headers, TLS settings, what public pages and `robots.txt` contain, and `check_ai_block.py`. No payloads, no scanners, no login attempts. |

**Out of scope, never targeted:**

- Cloudflare itself (`*.cloudflare.com` and Cloudflare-owned addresses), Oracle Cloud's infrastructure and services, GitHub, UptimeRobot, and the email provider.
- Other customers of any of these providers.
- The servers' IP addresses. They answer only SSH, which is out of scope: the site is reached only through its hostnames.
- People: no phishing or social engineering. No physical access.

## Limits

- **No denial of service.** No floods, no load or stress tests against staging or production. Load is tested on the local stack only.
- **Throttled scanners.** Against staging, at most 10 requests a second from all tools together, and one scan at a time.
- **Rate limit checks** send only enough requests to cross the limit (the API allows 60 a minute), then stop.
- **Login attacks** target a dedicated test account, or an email with no account, never the administrator's account. Otherwise the lockout would lock the administrator out.
- **No data destruction.** A test that changes content creates its own and removes it, as the end-to-end tests do. If something is lost, staging is restored from its backup.
- **Skip `/cdn-cgi/`:** Cloudflare serves these paths, not the site, so findings there are false positives.

## Before a test round on staging

1. **Open an issue** for the round: goal, dates, tools, source address. It stays open until the round is reported.
2. **Notify Oracle** by email, as its testing policy asks, before testing begins (see [Provider policies](#provider-policies)).
3. **Check the Cloudflare settings** with `deploy/cloudflare/configure.py`, so the test meets the configuration that production has.
   - Do not weaken the WAF or bot rules to let a tool through. A finding that only exists without the edge is tested on the local stack instead.
4. **Confirm staging is healthy** and that its last backup is recent.

## During

**Stop at once** if any of these happens:
- staging stops answering or its server runs out of memory;
- production shows any effect;
- a test reaches data that should not be reachable. Stop, record what was seen, and treat it as a finding.

Keep a log: commands, times, and what each one showed. The report is written from it.

## After

1. **Clean up:** remove test content, unlock test accounts, delete anything uploaded.
2. **Check** that staging is healthy and that the Cloudflare settings are unchanged (`configure.py` again).
3. **Record the findings.**
   - Vulnerabilities go to a draft [security advisory](https://docs.github.com/en/code-security/security-advisories/working-with-repository-security-advisories/creating-a-repository-security-advisory), not to a public issue, until they are fixed and deployed.
   - Each finding gets a test that fails while it exists, when one can be written.
4. **Close the round's issue** with a link to the report.

## Findings that reach production

A finding confirmed on staging is assumed to exist in production too, since both run the same code. It is fixed through the normal flow (pull request, CI, staging, release), with priority by severity. Production is never tested to confirm it.

## Provider policies

| Provider | What it allows | What it asks |
|---|---|---|
| **Cloudflare** ([policy](https://developers.cloudflare.com/fundamentals/reference/scans-penetration/)) | Scans and penetration tests of the customer's own zones, registered DNS entries and addresses. | Throttle scans to a reasonable rate. Scans should find vulnerabilities, not exploit them. Simulated DDoS needs a separate notice ([guidelines](https://developers.cloudflare.com/ddos-protection/reference/simulate-ddos-attack/)), which is why denial of service is out of scope here. |
| **Oracle Cloud** ([policy](https://docs.oracle.com/iaas/Content/Security/Concepts/security_testing-policy.htm)) | Tests of the customer's own components, such as its compute instances. Oracle's own infrastructure, shared services, other customers and Oracle's SaaS offerings are off limits. | No permission is needed, but Oracle must be notified before testing begins, by email to its security testing group. See the template below. |

Cloudflare's policy also notes some expected scanner findings. Ports other than 80 and 443 appear open on its addresses, because the network is shared. Any "ROBOT" vulnerability finding is a false positive for a site behind Cloudflare. Neither is a finding.

Oracle's policy pages move and are not always reachable without a browser. Before each round, check the current version and the notification address it gives.

### Notice to Oracle (template)

Send it from the account owner's address to the address Oracle's current policy gives (at the last review, `security_test_notification_grp@oracle.com`):

```
Subject: Security testing notification

Start date and duration: <date>, <n> days
Purpose: security testing of our own web application
Description: web application tests (scanning, OWASP API checks, authentication and
input validation tests), rate-limited, no denial of service
Source IP addresses: <addresses the tests run from>
Services to be tested: Compute instance <name>, reached through its own domain
Target tenancy: <tenancy name>
Contact: <name and email>
```
