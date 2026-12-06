"""HTTP for the scenarios: the standard library, a cookie jar, a request rate cap.

Every request goes through Client.request, which never raises on an HTTP error
status: a refusal (403, 404, 429) is what most scenarios expect to see.
"""
import http.cookiejar
import json
import time
import urllib.error
import urllib.request
from dataclasses import dataclass

USER_AGENT = "underplot-bas/1.0 (security test of our own site)"


@dataclass
class Response:
    status: int
    headers: dict
    body: str
    elapsed: float

    def json(self):
        return json.loads(self.body)


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class Client:
    """One visitor: its own cookies, at most `rate` requests a second (None: no cap)."""

    def __init__(self, rate=None, follow_redirects=True, timeout=20):
        handlers = [urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())]
        if not follow_redirects:
            handlers.append(_NoRedirect())
        self._opener = urllib.request.build_opener(*handlers)
        self._interval = 1 / rate if rate else 0
        self._last = 0.0
        self._timeout = timeout
        self.count = 0

    def request(self, method, url, headers=None, data=None, json_body=None):
        wait = self._last + self._interval - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        all_headers = {"User-Agent": USER_AGENT, "Accept": "*/*", **(headers or {})}
        if json_body is not None:
            data = json.dumps(json_body).encode()
            all_headers.setdefault("Content-Type", "application/json")
        req = urllib.request.Request(url, data=data, headers=all_headers, method=method)
        started = time.monotonic()
        self._last = started
        self.count += 1
        try:
            with self._opener.open(req, timeout=self._timeout) as resp:
                body = resp.read().decode("utf-8", "replace")
                return Response(resp.status, {k.lower(): v for k, v in resp.headers.items()}, body, time.monotonic() - started)
        except urllib.error.HTTPError as err:
            body = err.read().decode("utf-8", "replace")
            return Response(err.code, {k.lower(): v for k, v in err.headers.items()}, body, time.monotonic() - started)

    def get(self, url, **kwargs):
        return self.request("GET", url, **kwargs)

    def post(self, url, **kwargs):
        return self.request("POST", url, **kwargs)
