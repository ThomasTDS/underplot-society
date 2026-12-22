"""The attacks. Each scenario runs one attack and returns the checks it proved:
whether the defence that should stop it did.

A scenario gets the target (addresses and what to expect there) and a function
that makes a new Client, one per simulated attacker.
"""
import html
import json
import re
import secrets
import time
import urllib.parse
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


@dataclass
class Check:
    scenario: str
    name: str
    outcome: str  # "pass", "fail" or "skip"
    detail: str = ""


def check(scenario, name, passed, detail=""):
    return Check(scenario, name, "pass" if passed else "fail", detail)


# --- Brute force on the admin sign-in -------------------------------------------

# Filament limits each address to 5 sign-in attempts a minute. The panel locks an
# account for 15 minutes after 10 failures (backend/app/Filament/Auth/Login.php).
PER_ADDRESS = 5
PER_ACCOUNT = 10
WINDOW = 62  # the per-address window is a minute; a little more to be sure


def parse_login_page(page):
    """The Livewire details needed to submit the sign-in form."""
    csrf = re.search(r'data-csrf="([^"]+)"', page)
    uri = re.search(r'data-update-uri="([^"]+)"', page)
    snapshot = re.search(r'wire:snapshot="([^"]+)"', page)
    if not (csrf and uri and snapshot):
        raise ValueError("not the sign-in page: no Livewire form found")
    return csrf.group(1), html.unescape(uri.group(1)), html.unescape(snapshot.group(1))


def classify_login(response):
    """rejected: wrong credentials. blocked: refused before checking them (Filament
    sends a notification instead of the form's error). Anything else: unexpected."""
    if response.status != 200:
        return f"unexpected ({response.status})"
    if "These credentials do not match" in response.body:
        return "rejected"
    try:
        if response.json().get("filamentNotifications"):
            return "blocked"
    except (ValueError, AttributeError):
        pass
    return "unexpected"


def try_login(client, admin, email):
    """One sign-in attempt with a wrong password, on a freshly loaded form."""
    page = client.get(f"{admin}/admin/login")
    csrf, uri, snapshot = parse_login_page(page.body)
    body = {
        "_token": csrf,
        "components": [{
            "snapshot": snapshot,
            "updates": {"data.email": email, "data.password": "bas-" + secrets.token_hex(8)},
            "calls": [{"path": "", "method": "authenticate", "params": []}],
        }],
    }
    return classify_login(client.post(uri, json_body=body, headers={"X-Livewire": "1", "Accept": "application/json"}))


def login_bruteforce(target, new_client, sleep=time.sleep):
    """Guess the password of an account that does not exist (never a real one,
    docs/security/testing-scope.md), until the address and then the account are
    refused. Takes about two minutes: it waits for the per-address limit to pass."""
    name = "Brute force on the admin sign-in"
    client = new_client()
    email = f"bas-{secrets.token_hex(4)}@example.test"
    checks = []

    first = [try_login(client, target.admin, email) for _ in range(PER_ADDRESS + 1)]
    checks.append(check(
        name,
        f"An address is refused after {PER_ADDRESS} attempts a minute",
        first[:PER_ADDRESS] == ["rejected"] * PER_ADDRESS and first[PER_ADDRESS] == "blocked",
        ", ".join(first),
    ))

    sleep(WINDOW)
    second = [try_login(client, target.admin, email) for _ in range(PER_ACCOUNT - PER_ADDRESS)]
    sleep(WINDOW)
    after = try_login(client, target.admin, email)
    checks.append(check(
        name,
        f"The account is locked after {PER_ACCOUNT} failures, even once the address may try again",
        second == ["rejected"] * len(second) and after == "blocked",
        f"{', '.join(second)}; then {after}",
    ))

    other = try_login(client, target.admin, f"bas-{secrets.token_hex(4)}@example.test")
    checks.append(check(name, "Another account can still be tried: the lock is per account", other == "rejected", other))
    return checks


# --- Injection ------------------------------------------------------------------

PAYLOADS = {
    "SQL injection": ["' OR '1'='1", "1' OR 1=1--", "1; SELECT pg_sleep(3)--", "' UNION SELECT NULL,NULL--"],
    "Cross-site scripting": ['<script>alert("bas")</script>', '"><img src=x onerror=alert("bas")>'],
    "Path traversal": ["../../../../etc/passwd", "..%2f..%2f..%2f..%2fetc%2fpasswd", "../../.env"],
}

# Where a visitor can put text: query parameters, and the slug in the path.
SURFACES = {
    "API": ["/api/v1/en/articles?area={q}", "/api/v1/en/articles?per_page={q}", "/api/v1/en/articles?page={q}", "/api/v1/en/articles/{p}"],
    "site": ["/en/articles?area={q}", "/en/articles/{p}"],
}

LEAKS = re.compile(r"root:x:0:0|APP_KEY=|DB_PASSWORD=|SQLSTATE|syntax error at or near|Stack trace", re.I)
SLOW = 2.5  # seconds: pg_sleep(3) would take longer


def injection_url(base, template, payload):
    return base + template.format(q=urllib.parse.quote(payload, safe=""), p=urllib.parse.quote(payload, safe="/%."))


def injection_problem(kind, payload, response):
    """What is wrong with the answer to an injected request, or None."""
    if response.status >= 500:
        return f"error {response.status}"
    if response.elapsed > SLOW:
        return f"took {response.elapsed:.1f} s"
    if LEAKS.search(response.body):
        return "leaked " + LEAKS.search(response.body).group(0)
    if kind == "Cross-site scripting" and payload in response.body:
        return "payload echoed unescaped"
    return None


def wait_out_rate_limit(client, target, sleep):
    """Start with the API answering. Whatever ran just before (ZAP, in CI) may have used
    up this minute's requests: the injected ones would then be refused with 429, not
    answered with the 4xx the burst_4xx event counts, and `detection` would miss it."""
    response = client.get(f"{target.api}/api/v1/en/areas")
    if response.status == 429:
        retry_after = response.headers.get("retry-after", "")
        sleep(min(int(retry_after) if retry_after.isdigit() else 60, 65) + 1)


def injection(target, new_client, sleep=time.sleep):
    """Send each payload to every place a visitor can put text. Every answer must be
    a refusal or an ordinary page: no server error, no delay, no leak, no echo."""
    client = new_client()
    wait_out_rate_limit(client, target, sleep)
    checks = []
    for kind, payloads in PAYLOADS.items():
        for surface, templates in SURFACES.items():
            base = target.api if surface == "API" else target.site
            problems, statuses = [], set()
            for template in templates:
                for payload in payloads:
                    response = client.get(injection_url(base, template, payload))
                    statuses.add(response.status)
                    problem = injection_problem(kind, payload, response)
                    if problem:
                        problems.append(f"{template} {payload!r}: {problem}")
            detail = "; ".join(problems) if problems else "answers: " + ", ".join(map(str, sorted(statuses)))
            checks.append(check("Injection", f"{kind} in the {surface}", not problems, detail))
    return checks


# --- Rate abuse -----------------------------------------------------------------


def rate_abuse(target, new_client, sleep=time.sleep):
    """Ask the API as fast as allowed until it answers 429, then stop, wait as told
    and check it answers again. Sends at most the limit and a few more."""
    name = "Rate abuse on the API"
    client = new_client()
    url = f"{target.api}/api/v1/en/areas"
    statuses = []
    for _ in range(target.rate_limit + 5):
        response = client.get(url)
        statuses.append(response.status)
        if response.status == 429:
            break
    if statuses[-1] != 429:
        return [check(name, f"Refused with 429 within {target.rate_limit} requests a minute", False, f"{len(statuses)} requests, none refused")]

    retry_after = response.headers.get("retry-after", "")
    checks = [
        check(name, f"Refused with 429 within {target.rate_limit} requests a minute", len(statuses) <= target.rate_limit + 1, f"refused at request {len(statuses)}"),
        check(name, "The refusal says when to come back (Retry-After)", retry_after.isdigit(), retry_after or "no header"),
        check(name, "Refused requests do not reach the server's errors", 500 not in statuses and 502 not in statuses and 503 not in statuses, ""),
    ]
    sleep(min(int(retry_after) if retry_after.isdigit() else 60, 65) + 1)
    again = client.get(url).status
    checks.append(check(name, "It answers again once the wait is over", again == 200, str(again)))
    return checks


# --- AI training crawlers -------------------------------------------------------

BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"


def ai_crawlers(target, new_client, sleep=time.sleep):
    """A few crawlers from frontend/src/seo/ai-crawlers.json must get 403 at the edge,
    a browser 200 (the full list: deploy/cloudflare/check_ai_block.py)."""
    name = "AI training crawlers"
    if not target.edge:
        return [Check(name, "Blocked at the edge", "skip", "no edge in front of this target (Cloudflare's WAF)")]
    crawlers = json.loads((ROOT / "frontend" / "src" / "seo" / "ai-crawlers.json").read_text(encoding="utf-8"))
    client = new_client()
    agent = lambda bot: f"Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; {bot}/1.0; +https://example.com/bot)"
    sample = crawlers["training"][:2] + crawlers["agents"][:1]
    answers = {bot: client.get(f"{target.site}/en", headers={"User-Agent": agent(bot)}).status for bot in sample}
    browser = client.get(f"{target.site}/en", headers={"User-Agent": BROWSER}).status
    return [
        check(name, "Blocked at the edge (403)", all(s == 403 for s in answers.values()), ", ".join(f"{b} {s}" for b, s in answers.items())),
        check(name, "A browser still gets the page", browser == 200, str(browser)),
    ]


# --- Internal endpoints ---------------------------------------------------------


def internal_endpoints(target, new_client, sleep=time.sleep):
    """The site's and the API's internal endpoints, called from the internet: they
    must not exist for such a request, even with the right secret where it is known."""
    name = "Internal endpoints from the internet"
    client = new_client()
    auth = {"Authorization": f"Bearer {target.secret or 'bas-' + secrets.token_hex(20)}", **target.internet_headers}
    calls = {
        "revalidate (site)": client.post(f"{target.site}/internal/revalidate", headers=auth, json_body={"tags": ["content"]}),
        "article-exists (site)": client.get(f"{target.site}/internal/article-exists?locale=en&slug=x", headers=auth),
        "page-views (API)": client.post(f"{target.api}/api/internal/page-views", headers=auth, json_body={"path": "/en"}),
    }
    # 404 from the app; 403 if the edge refuses it first.
    return [check(name, f"{endpoint} is refused", r.status in (403, 404), str(r.status)) for endpoint, r in calls.items()]


# --- Detection ------------------------------------------------------------------

# The security events each attack must leave in the backend's log, for the servers'
# alert script (deploy/monitoring/security_alerts.py) to mail.
EXPECTED_EVENTS = {
    "injection": ["burst_4xx"],
    "login": ["admin_login_throttled", "admin_login_locked"],
    "rate": ["burst_429"],
}

# Set by bas.py before the scenarios run.
RUN = {"started": time.time(), "names": []}


def detection(target, new_client, sleep=time.sleep):
    """The attacks above were noticed: each left the security events that make an
    alert. Locally only, where the backend's log can be read; on staging, the alert
    email is the proof."""
    name = "Detection"
    if target.name != "local":
        return [Check(name, "The attacks left security events", "skip", "check the alert email for this round")]
    import subprocess  # only here: the other scenarios need nothing but HTTP

    result = subprocess.run(
        ["docker", "logs", "--since", str(int(RUN["started"]) - 5), "underplot-backend-1"],
        capture_output=True, text=True, timeout=60, check=False,
    )
    found = set(re.findall(r"Security event: (\w+)", result.stdout + result.stderr))
    checks = []
    for scenario in RUN["names"]:
        for event in EXPECTED_EVENTS.get(scenario, []):
            checks.append(check(name, f"{scenario} left the {event} event", event in found, "found" if event in found else "missing"))
    return checks or [Check(name, "The attacks left security events", "skip", "no scenario with an expected event ran")]


SCENARIOS = {
    "injection": injection,
    "internal": internal_endpoints,
    "ai-crawlers": ai_crawlers,
    "login": login_bruteforce,
    "rate": rate_abuse,
    "detection": detection,
}
