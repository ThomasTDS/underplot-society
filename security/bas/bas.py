"""Breach and attack simulation: run attacks against our own stack and check that
each defence reacted as it should.

  python security/bas/bas.py --target local
  python security/bas/bas.py --target local --only injection,internal
  python security/bas/bas.py --target staging --round https://github.com/.../issues/NN

Targets and limits follow docs/security/testing-scope.md:
- local: the Docker stack on this machine (or a CI runner). Anything goes.
- staging: at most 10 requests a second, and only within a test round: --round
  is the round's issue, opened after Oracle was notified.
- production is never a target.

Writes a Markdown report to security/bas/reports/ (and to the CI job summary), and
exits 1 if any defence did not react. Only the Python standard library is used.
"""
import argparse
import os
import sys
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from client import Client  # noqa: E402
import scenarios  # noqa: E402
from scenarios import SCENARIOS, Check  # noqa: E402

REPORTS = Path(__file__).resolve().parent / "reports"


@dataclass(frozen=True)
class Target:
    name: str
    site: str
    api: str
    admin: str
    rate: float | None  # requests a second, from all scenarios together
    rate_limit: int  # the API's per-visitor limit a minute
    edge: bool  # Cloudflare in front
    secret: str | None = None  # the internal endpoints' secret, where it is public
    internet_headers: dict = field(default_factory=dict)  # what makes a request look as if it came from the internet


TARGETS = {
    "local": Target(
        name="local",
        site="http://127.0.0.1:3000",
        api="http://127.0.0.1:8000",
        admin="http://127.0.0.1:8000",
        rate=None,
        rate_limit=int(os.environ.get("API_RATE_LIMIT", "1000")),
        edge=False,
        # The local stack's fixed value (compose.yaml), never a server's.
        secret=os.environ.get("REVALIDATE_SECRET", "local-stack-revalidate-secret-not-for-servers"),
        # Cloudflare adds this header to every request it forwards.
        internet_headers={"CF-Connecting-IP": "203.0.113.7"},
    ),
    "staging": Target(
        name="staging",
        site="https://staging.underplotsociety.com.br",
        api="https://staging-admin.underplotsociety.com.br",
        admin="https://staging-admin.underplotsociety.com.br",
        rate=10,
        rate_limit=60,
        edge=True,
    ),
}


def parse_args(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--target", required=True, choices=sorted(TARGETS), help="never production")
    parser.add_argument("--round", help="the test round's issue (required for staging)")
    parser.add_argument("--only", help="comma-separated scenarios: " + ", ".join(SCENARIOS))
    args = parser.parse_args(argv)
    if args.target != "local" and not args.round:
        parser.error("a test round on staging needs its issue (--round): see docs/security/testing-scope.md")
    names = args.only.split(",") if args.only else list(SCENARIOS)
    unknown = [n for n in names if n not in SCENARIOS]
    if unknown:
        parser.error(f"unknown scenario(s): {', '.join(unknown)}")
    return args, names


def to_markdown(target, round_url, started, finished, requests, checks):
    mark = {"pass": "✅ pass", "fail": "❌ fail", "skip": "➖ skip"}
    failed = [c for c in checks if c.outcome == "fail"]
    lines = [
        "## Attack simulation (BAS)",
        "",
        f"- **Target:** {target.name} ({target.site}, {target.api})",
        *([f"- **Round:** {round_url}"] if round_url else []),
        f"- **Ran:** {started:%Y-%m-%d %H:%M:%S} to {finished:%H:%M:%S} UTC, {requests} requests",
        f"- **Result:** {'every defence reacted' if not failed else f'{len(failed)} defence(s) did not react'}",
        "",
        "| Attack | Defence | Result | Detail |",
        "|---|---|---|---|",
    ]
    for c in checks:
        detail = c.detail.replace("|", "\\|").replace("\n", " ")
        lines.append(f"| {c.scenario} | {c.name} | {mark[c.outcome]} | {detail} |")
    return "\n".join(lines) + "\n"


def wait_for_fresh_minute(now):
    """Seconds until five past the next minute. The backend writes a burst event once a
    minute at most, so requests sent just before (ZAP, in CI) may have used up this
    minute's. The five seconds keep that event out of the log `detection` reads."""
    return 65 - now % 60


def main(argv=None):
    args, names = parse_args(sys.argv[1:] if argv is None else argv)
    target = TARGETS[args.target]
    clients = []

    def new_client():
        # One cap for all simulated attackers together: they share one rate.
        client = Client(rate=target.rate)
        clients.append(client)
        return client

    if target.name == "local" and "detection" in names:
        wait = wait_for_fresh_minute(time.time())
        print(f"Starting in {wait:.0f} s, at the start of a minute", flush=True)
        time.sleep(wait)
    started = datetime.now(timezone.utc)
    scenarios.RUN.update(started=started.timestamp(), names=names)
    checks: list[Check] = []
    for name in names:
        print(f"== {name}", flush=True)
        t = time.monotonic()
        try:
            result = SCENARIOS[name](target, new_client)
        except Exception as err:  # a scenario that breaks is a finding to look at, not a pass
            result = [Check(name, "The scenario ran", "fail", f"{type(err).__name__}: {err}")]
        for c in result:
            print(f"   {c.outcome:4}  {c.name}  {c.detail[:160]}", flush=True)
        print(f"   ({time.monotonic() - t:.0f} s)", flush=True)
        checks.extend(result)
    finished = datetime.now(timezone.utc)

    markdown = to_markdown(target, args.round, started, finished, sum(c.count for c in clients), checks)
    REPORTS.mkdir(exist_ok=True)
    report = REPORTS / f"{target.name}-{started:%Y%m%d-%H%M%S}.md"
    report.write_text(markdown, encoding="utf-8")
    print(f"\nReport: {report}")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            summary.write(markdown)
    return 1 if any(c.outcome == "fail" for c in checks) else 0


if __name__ == "__main__":
    sys.exit(main())
