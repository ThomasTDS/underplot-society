"""Tell search engines (IndexNow: Bing, Yandex, Seznam, Naver...) which pages are new or changed.

Run in production by underplot-indexnow.timer, every 15 minutes. Reads the site's
sitemaps from the frontend on this server, not through Cloudflare, and sends the
pages whose <lastmod> changed since the last run. A scheduled text enters the
sitemap when it comes out, so it is sent then; one taken down leaves it, and is sent
too, so search engines find it gone. The first run sends every page.

Pages are remembered only once IndexNow accepts them: after an error, they are sent
again on the next run. Google does not use IndexNow; it reads the sitemaps.

The key is public by design: IndexNow checks that the site serves it, at
/indexnow.txt (frontend/public/indexnow.txt).

Only the Python standard library is used.

Usage:
  python3 indexnow.py              # what the timer runs
  python3 indexnow.py --dry-run    # print what would be sent, change nothing
"""
import argparse
import json
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlsplit

KEY = "f3dd083810f675147a262232c53b1d7b"
ENDPOINT = "https://api.indexnow.org/indexnow"
FRONTEND = "http://127.0.0.1:3000"
LOCALES = ("pt-br", "en", "es")
STATE = Path("/var/lib/underplot-indexnow/state.json")
MAX_URLS = 10_000  # IndexNow's limit per request

NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}


def parse_sitemap(xml: str) -> dict[str, str]:
    """Each page's address and its <lastmod> ("" when the page has none)."""
    pages = {}
    for url in ET.fromstring(xml).findall("s:url", NS):
        loc = url.findtext("s:loc", default="", namespaces=NS).strip()
        if loc:
            pages[loc] = url.findtext("s:lastmod", default="", namespaces=NS).strip()
    return pages


def changed(pages: dict[str, str], sent: dict[str, str]) -> list[str]:
    """The pages that are new, whose lastmod differs from what was sent, or that are gone."""
    new = [loc for loc, lastmod in pages.items() if loc not in sent or sent[loc] != lastmod]
    return new + [loc for loc in sent if loc not in pages]


def payload(urls: list[str]) -> dict:
    host = urlsplit(urls[0]).hostname
    if any(urlsplit(u).hostname != host for u in urls):
        raise ValueError("every address must be on the same host")
    return {"host": host, "key": KEY, "keyLocation": f"https://{host}/indexnow.txt", "urlList": urls}


def fetch(url: str) -> str:
    with urllib.request.urlopen(url, timeout=30) as response:
        return response.read().decode("utf-8")


def submit(body: dict) -> int:
    request = urllib.request.Request(
        ENDPOINT,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.status


def load_state() -> dict[str, str]:
    try:
        return json.loads(STATE.read_text())
    except FileNotFoundError:
        return {}


def save_state(sent: dict[str, str]) -> None:
    STATE.parent.mkdir(parents=True, exist_ok=True)
    tmp = STATE.with_suffix(".tmp")
    tmp.write_text(json.dumps(sent, sort_keys=True))
    tmp.replace(STATE)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dry-run", action="store_true", help="print what would be sent, change nothing")
    args = parser.parse_args()

    pages: dict[str, str] = {}
    for locale in LOCALES:
        pages.update(parse_sitemap(fetch(f"{FRONTEND}/sitemap/{locale}.xml")))

    sent = load_state()
    urls = changed(pages, sent)[:MAX_URLS]
    if not urls:
        return 0
    if args.dry_run:
        print("\n".join(urls))
        return 0

    try:
        status = submit(payload(urls))
    except urllib.error.HTTPError as error:
        # 4xx: a wrong key or address, worth reading in the journal; nothing is remembered.
        print(f"IndexNow refused {len(urls)} pages: HTTP {error.code} {error.read()[:300]!r}", file=sys.stderr)
        return 1
    except urllib.error.URLError as error:
        print(f"IndexNow unreachable: {error.reason}", file=sys.stderr)
        return 1

    for loc in urls:
        if loc in pages:
            sent[loc] = pages[loc]
        else:
            del sent[loc]
    save_state(sent)
    print(f"IndexNow: {len(urls)} pages sent (HTTP {status})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
