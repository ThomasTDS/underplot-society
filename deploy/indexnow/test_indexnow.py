import unittest
from pathlib import Path

import indexnow

SITEMAP = """<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
<url><loc>https://example.com/pt-br</loc><xhtml:link rel="alternate" hreflang="en" href="https://example.com/en" /></url>
<url><loc>https://example.com/pt-br/articles/a</loc><lastmod>2026-12-01T11:00:00.000Z</lastmod></url>
<url><loc>https://example.com/pt-br/articles/b</loc><lastmod>2026-12-02T11:00:00.000Z</lastmod></url>
</urlset>"""


class IndexNowTest(unittest.TestCase):
    def test_reads_each_page_and_its_lastmod(self):
        self.assertEqual(
            indexnow.parse_sitemap(SITEMAP),
            {
                "https://example.com/pt-br": "",
                "https://example.com/pt-br/articles/a": "2026-12-01T11:00:00.000Z",
                "https://example.com/pt-br/articles/b": "2026-12-02T11:00:00.000Z",
            },
        )

    def test_first_run_sends_every_page(self):
        pages = indexnow.parse_sitemap(SITEMAP)
        self.assertEqual(indexnow.changed(pages, {}), list(pages))

    def test_sends_only_new_changed_and_gone_pages(self):
        pages = indexnow.parse_sitemap(SITEMAP)
        sent = {
            "https://example.com/pt-br": "",
            "https://example.com/pt-br/articles/a": "2026-11-30T11:00:00.000Z",
            "https://example.com/pt-br/articles/gone": "2026-11-01T11:00:00.000Z",
        }
        self.assertEqual(
            indexnow.changed(pages, sent),
            ["https://example.com/pt-br/articles/a", "https://example.com/pt-br/articles/b", "https://example.com/pt-br/articles/gone"],
        )
        self.assertEqual(indexnow.changed(pages, dict(pages)), [])

    def test_payload_names_the_host_and_where_the_key_is(self):
        body = indexnow.payload(["https://example.com/pt-br", "https://example.com/en"])
        self.assertEqual(body["host"], "example.com")
        self.assertEqual(body["keyLocation"], "https://example.com/indexnow.txt")
        self.assertEqual(body["key"], indexnow.KEY)
        with self.assertRaises(ValueError):
            indexnow.payload(["https://example.com/a", "https://other.example/b"])

    def test_the_site_serves_the_same_key(self):
        served = Path(__file__).resolve().parents[2] / "frontend" / "public" / "indexnow.txt"
        self.assertEqual(served.read_text().strip(), indexnow.KEY)


if __name__ == "__main__":
    unittest.main()
