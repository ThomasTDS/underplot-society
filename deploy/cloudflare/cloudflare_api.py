"""The Cloudflare API client the scripts in this folder share (standard library only)."""
import json
import os
import sys
import urllib.error
import urllib.request

API = "https://api.cloudflare.com/client/v4"


def log(msg):
    """Progress goes to stderr, so stdout stays free for values meant to be piped."""
    print(msg, file=sys.stderr, flush=True)


def env(name):
    """A required setting from the environment, or a clear exit."""
    value = os.environ.get(name, "").strip()
    if not value:
        raise SystemExit(f"Set {name}")
    return value


class Cloudflare:
    def __init__(self, token):
        self.token = token

    def call(self, method, path, body=None):
        """The request's "result". Any failure exits with the API's error codes and messages."""
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(API + path, data=data, method=method, headers={
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json",
        })
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                payload = json.load(resp)
        except urllib.error.HTTPError as err:
            raise SystemExit(f"{method} {path} failed: {err.code} {_errors(json.load(err))}") from None
        if not payload.get("success"):
            raise SystemExit(f"{method} {path} failed: {_errors(payload)}")
        return payload["result"]


def _errors(payload):
    return [(e.get("code"), e.get("message")) for e in payload.get("errors", [])]
