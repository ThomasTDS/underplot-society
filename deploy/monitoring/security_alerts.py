"""Mail the backend's security events to the maintainer, through the alert Worker.

Run on each server by underplot-security-alerts.timer, every 5 minutes. Reads the
backend container's log since the last run, picks the lines the backend wrote with
App\\Support\\SecurityLog (a "security_event" field), and posts a summary to the alert
Worker (deploy/alerts), which emails it.

At most one email every 30 minutes: events found in between wait in the state file
and go in the next email, so a long attack is summed up, not mailed line by line.

Only the Python standard library is used. Settings, in /etc/underplot/alerts.env
(root only):

  ALERT_URL      the Worker's address, printed by deploy/alerts/deploy_worker.py
  ALERT_SECRET   the secret the Worker expects
  ENVIRONMENT    staging or production
  CONTAINER      optional; the backend container (default underplot-backend-1)

Usage:
  python3 security_alerts.py                 # what the timer runs
  python3 security_alerts.py --test          # mail a test alert now
"""
import argparse
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

STATE = Path("/var/lib/underplot-alerts/state.json")
ENV_FILE = Path("/etc/underplot/alerts.env")
COOLDOWN = 30 * 60
FIRST_LOOK_BACK = 10 * 60  # on the very first run, the last 10 minutes
MAX_PENDING = 1000  # a long attack is counted, not stored line by line

EVENT = re.compile(r'^\[(?P<time>[^\]]+)\] \S+\.WARNING: Security event: (?P<event>\w+) (?P<context>\{.*\})')

DESCRIPTIONS = {
    "admin_login_locked": "An admin account was locked after 10 failed sign-ins",
    "admin_login_throttled": "Sign-in attempts were refused: more than 5 a minute from one address",
    "burst_4xx": "A burst of refused requests (4xx): someone probing for paths",
    "burst_429": "A burst of rate-limited requests (429): someone hammering the API",
}


def read_env(path=ENV_FILE):
    settings = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            settings[key.strip()] = value.strip().strip('"')
    return settings


def parse_events(log_text):
    """The security events in a stretch of the backend's log."""
    events = []
    for line in log_text.splitlines():
        match = EVENT.search(line)
        if not match:
            continue
        try:
            context = json.loads(match.group("context"))
        except ValueError:
            context = {}
        context.pop("security_event", None)
        events.append({"time": match.group("time"), "event": match.group("event"), "context": context})
    return events


def summary(events, environment, dropped=0):
    """The alert for a list of events: a subject and lines, most frequent first."""
    counts = {}
    for e in events:
        counts[e["event"]] = counts.get(e["event"], 0) + 1
    ordered = sorted(counts.items(), key=lambda item: -item[1])
    subject = DESCRIPTIONS.get(ordered[0][0], ordered[0][0]) if len(ordered) == 1 else f"{len(events)} security events"
    lines = [f"{environment}: {len(events)} security event(s), from {events[0]['time']} to {events[-1]['time']} (server time, UTC).", ""]
    for event, count in ordered:
        lines.append(f"{count} x {DESCRIPTIONS.get(event, event)}")
    if dropped:
        lines.append(f"... and {dropped} earlier event(s), not kept: the attack went on for a while.")
    accounts = sorted({e["context"]["account"] for e in events if "account" in e["context"]})
    if accounts:
        lines += ["", "Locked accounts (start of the hash of the email): " + ", ".join(accounts)]
    lines += [
        "",
        "What to do: docs/security/incident-response.md. On the server:",
        "  sudo docker logs --since 1h underplot-backend-1 2>&1 | grep 'Security event'",
    ]
    return {"environment": environment, "subject": subject, "lines": lines}


def decide(state, new_events, now):
    """Add the new events to those waiting; return the events to mail now (or [])
    and the new state."""
    pending = state.get("pending", []) + new_events
    dropped = state.get("dropped", 0) + max(0, len(pending) - MAX_PENDING)
    pending = pending[-MAX_PENDING:]
    last_sent = state.get("last_sent", 0)
    if pending and now - last_sent >= COOLDOWN:
        return pending, {**state, "pending": [], "dropped": 0, "last_sent": now, "sent_dropped": dropped}
    return [], {**state, "pending": pending, "dropped": dropped}


def post(url, secret, alert):
    req = urllib.request.Request(url, method="POST", data=json.dumps(alert).encode(), headers={
        "Authorization": f"Bearer {secret}",
        "Content-Type": "application/json",
        "User-Agent": "underplot-alerts/1.0",
    })
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.status


def container_log(container, since):
    result = subprocess.run(
        ["docker", "logs", "--since", str(int(since)), container],
        capture_output=True, text=True, timeout=60, check=False,
    )
    # The backend logs to stderr; docker logs gives each stream back as it was.
    return result.stdout + result.stderr if result.returncode == 0 else ""


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--test", action="store_true", help="mail a test alert now")
    args = parser.parse_args()
    settings = read_env()
    environment = settings["ENVIRONMENT"]

    if args.test:
        alert = {"environment": environment, "subject": "Test alert from the server", "lines": [f"{environment}: alerts from this server reach the mailbox."]}
        print(post(settings["ALERT_URL"], settings["ALERT_SECRET"], alert))
        return

    now = time.time()
    state = json.loads(STATE.read_text()) if STATE.exists() else {}
    since = state.get("since", now - FIRST_LOOK_BACK)
    events = parse_events(container_log(settings.get("CONTAINER", "underplot-backend-1"), since))
    to_send, state = decide(state, events, now)
    state["since"] = now

    failed = None
    if to_send:
        dropped = state.pop("sent_dropped", 0)
        try:
            post(settings["ALERT_URL"], settings["ALERT_SECRET"], summary(to_send, environment, dropped))
            print(f"{datetime.now(timezone.utc):%H:%M} sent {len(to_send)} event(s)")
        except (urllib.error.URLError, OSError) as err:
            # Kept for the next run; the timer's failures show in systemctl status.
            state["pending"] = (to_send + state["pending"])[-MAX_PENDING:]
            state["dropped"] = state.get("dropped", 0) + dropped
            state["last_sent"] = 0
            failed = err

    STATE.parent.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps(state))
    if failed:
        sys.exit(f"Could not send the alert: {failed}")


if __name__ == "__main__":
    main()
