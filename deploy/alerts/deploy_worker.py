"""Publish the alert Worker (worker.mjs and alerts.mjs) on Cloudflare. Idempotent.

  1. Uploads the Worker with its bindings: email to the project mailbox, which must
     already be a verified Email Routing destination (deploy/cloudflare/email_routing.py),
     the zone, the WAF threshold, and two secrets.
  2. Schedules the hourly WAF check.
  3. Serves it on the account's workers.dev subdomain, which it creates if the account
     has none. workers.dev is outside the zone, so the zone's bot rules do not stand in
     the way of the servers' requests.

Only the Python standard library is used. Settings come from the environment:

  CLOUDFLARE_API_TOKEN  the deploy token, with Account: Workers Scripts Edit and
                        Email Routing Addresses Read, Zone: Zone Read
  ANALYTICS_TOKEN       a separate read-only token (Zone: Analytics Read), stored in the
                        Worker as a secret to read the WAF events
  ALERT_SECRET          the secret the servers send (at least 32 characters); the same
                        value goes to /etc/underplot/alerts.env on each server

Usage:
  python deploy_worker.py --zone underplotsociety.com.br
  python deploy_worker.py --zone underplotsociety.com.br --test   # also mail a test alert
"""
import argparse
import json
import secrets
import sys
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "cloudflare"))

from cloudflare_api import API, Cloudflare, env, log  # noqa: E402

NAME = "underplot-alerts"
SUBDOMAIN = "underplotsociety"
CRON = "7 * * * *"  # hourly, off the top of the hour
COMPATIBILITY_DATE = "2026-11-01"
WAF_HOURLY_THRESHOLD = 300


def upload(token, account, files, metadata):
    """PUT the Worker as multipart form data: the metadata, then each module."""
    boundary = "----underplot" + secrets.token_hex(12)
    parts = [("metadata", "metadata.json", "application/json", json.dumps(metadata).encode())]
    parts += [(name, name, "application/javascript+module", content) for name, content in files.items()]
    body = b""
    for field, filename, content_type, content in parts:
        body += (
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"{field}\"; filename=\"{filename}\"\r\n"
            f"Content-Type: {content_type}\r\n\r\n"
        ).encode() + content + b"\r\n"
    body += f"--{boundary}--\r\n".encode()
    req = urllib.request.Request(
        f"{API}/accounts/{account}/workers/scripts/{NAME}",
        data=body,
        method="PUT",
        headers={"Authorization": f"Bearer {token}", "Content-Type": f"multipart/form-data; boundary={boundary}"},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            payload = json.load(resp)
    except urllib.error.HTTPError as err:
        raise SystemExit(f"Upload failed: {err.code} {json.load(err).get('errors')}") from None
    if not payload.get("success"):
        raise SystemExit(f"Upload failed: {payload.get('errors')}")


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--zone", required=True)
    parser.add_argument("--threshold", type=int, default=WAF_HOURLY_THRESHOLD, help="WAF events an hour that make an alert")
    parser.add_argument("--test", action="store_true", help="mail a test alert once it is published")
    args = parser.parse_args()

    token = env("CLOUDFLARE_API_TOKEN")
    analytics = env("ANALYTICS_TOKEN")
    alert_secret = env("ALERT_SECRET")
    if len(alert_secret) < 32:
        raise SystemExit("ALERT_SECRET must have at least 32 characters")
    cf = Cloudflare(token)

    zone = cf.call("GET", f"/zones?name={args.zone}")
    if not zone:
        raise SystemExit(f"Zone not found: {args.zone}")
    zone_id, account = zone[0]["id"], zone[0]["account"]["id"]

    verified = [a["email"] for a in cf.call("GET", f"/accounts/{account}/email/routing/addresses") if a.get("verified")]
    if len(verified) != 1:
        raise SystemExit(f"Expected exactly one verified Email Routing destination, found {len(verified)}")

    log(f"== uploading {NAME}")
    upload(token, account, {
        "worker.mjs": (HERE / "worker.mjs").read_bytes(),
        "alerts.mjs": (HERE / "alerts.mjs").read_bytes(),
    }, {
        "main_module": "worker.mjs",
        "compatibility_date": COMPATIBILITY_DATE,
        "bindings": [
            {"type": "send_email", "name": "MAILER", "destination_address": verified[0]},
            {"type": "plain_text", "name": "ALERT_TO", "text": verified[0]},
            {"type": "plain_text", "name": "ALERT_FROM", "text": f"alerts@{args.zone}"},
            {"type": "plain_text", "name": "ZONE_ID", "text": zone_id},
            {"type": "plain_text", "name": "WAF_HOURLY_THRESHOLD", "text": str(args.threshold)},
            {"type": "secret_text", "name": "ALERT_SECRET", "text": alert_secret},
            {"type": "secret_text", "name": "ANALYTICS_TOKEN", "text": analytics},
        ],
    })

    log(f"== hourly WAF check ({CRON})")
    cf.call("PUT", f"/accounts/{account}/workers/scripts/{NAME}/schedules", [{"cron": CRON}])

    log("== workers.dev")
    try:
        subdomain = cf.call("GET", f"/accounts/{account}/workers/subdomain")["subdomain"]
    except SystemExit:
        subdomain = cf.call("PUT", f"/accounts/{account}/workers/subdomain", {"subdomain": SUBDOMAIN})["subdomain"]
    cf.call("POST", f"/accounts/{account}/workers/scripts/{NAME}/subdomain", {"enabled": True, "previews_enabled": False})
    url = f"https://{NAME}.{subdomain}.workers.dev/alert"
    log(f"   {url}")

    if args.test:
        req = urllib.request.Request(url, method="POST", data=json.dumps({
            "environment": "staging",
            "subject": "Test alert",
            "lines": ["The alert Worker was published and can send email."],
        }).encode(), headers={"Authorization": f"Bearer {alert_secret}", "Content-Type": "application/json", "User-Agent": "underplot-alerts/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                log(f"== test alert: {resp.status}")
        except urllib.error.HTTPError as err:
            raise SystemExit(f"Test alert failed: {err.code} {err.read()[:200]!r}") from None

    # The URL is not a secret; the servers need it in /etc/underplot/alerts.env.
    print(url)


if __name__ == "__main__":
    main()
