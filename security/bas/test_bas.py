"""Tests of the parts that need no server: python -m unittest discover -s security/bas"""
import json
import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import bas  # noqa: E402
import scenarios  # noqa: E402
from client import Response  # noqa: E402


def response(status=200, body="", elapsed=0.1, headers=None):
    return Response(status, headers or {}, body, elapsed)


class FakeClient:
    def __init__(self, answers):
        self.answers = list(answers)
        self.urls = []

    def get(self, url):
        self.urls.append(url)
        return self.answers.pop(0) if self.answers else response(404)


class InjectionStart(unittest.TestCase):
    TARGET = bas.TARGETS["local"]

    def test_waits_for_the_api_when_it_starts_refused(self):
        client, waits = FakeClient([response(429, headers={"retry-after": "41"})]), []
        scenarios.injection(self.TARGET, lambda: client, sleep=waits.append)
        self.assertEqual(waits, [42])
        self.assertTrue(client.urls[0].endswith("/api/v1/en/areas"))

    def test_starts_at_once_when_the_api_answers(self):
        client, waits = FakeClient([response(200)]), []
        checks = scenarios.injection(self.TARGET, lambda: client, sleep=waits.append)
        self.assertEqual(waits, [])
        self.assertTrue(all(c.outcome == "pass" for c in checks))


class Targets(unittest.TestCase):
    def test_production_is_not_a_target(self):
        self.assertNotIn("production", bas.TARGETS)
        with self.assertRaises(SystemExit):
            bas.parse_args(["--target", "production"])

    def test_staging_needs_a_round(self):
        with self.assertRaises(SystemExit):
            bas.parse_args(["--target", "staging"])
        args, names = bas.parse_args(["--target", "staging", "--round", "https://github.com/o/r/issues/1"])
        self.assertEqual(args.target, "staging")
        self.assertEqual(names, list(scenarios.SCENARIOS))

    def test_staging_is_throttled_and_has_no_secret(self):
        staging = bas.TARGETS["staging"]
        self.assertLessEqual(staging.rate, 10)
        self.assertIsNone(staging.secret)
        self.assertTrue(staging.edge)

    def test_only_known_scenarios(self):
        self.assertEqual(bas.parse_args(["--target", "local", "--only", "rate,login"])[1], ["rate", "login"])
        with self.assertRaises(SystemExit):
            bas.parse_args(["--target", "local", "--only", "flood"])


class FreshMinute(unittest.TestCase):
    def test_starts_five_seconds_into_the_next_minute(self):
        minute = 1_800_000_000  # on the minute
        for second in (0, 5, 30, 59.5):
            with self.subTest(second=second):
                start = minute + second + bas.wait_for_fresh_minute(minute + second)
                self.assertAlmostEqual(start, minute + 65)


class Login(unittest.TestCase):
    PAGE = (
        '<html data-csrf="tok" data-update-uri="http://h/livewire-1/update">'
        '<div wire:snapshot="{&quot;data&quot;:{&quot;email&quot;:null}}"></div>'
        '<div wire:snapshot="{&quot;other&quot;:1}"></div></html>'
    )

    def test_reads_the_first_component_of_the_page(self):
        self.assertEqual(
            scenarios.parse_login_page(self.PAGE),
            ("tok", "http://h/livewire-1/update", '{"data":{"email":null}}'),
        )

    def test_refuses_a_page_without_the_form(self):
        with self.assertRaises(ValueError):
            scenarios.parse_login_page("<html>Just a moment...</html>")

    def test_classifies_the_answers(self):
        rejected = json.dumps({"components": [{"effects": {"html": "These credentials do not match our records."}}]})
        blocked = json.dumps({"components": [{"effects": {"html": "<form>"}}], "filamentNotifications": True})
        self.assertEqual(scenarios.classify_login(response(body=rejected)), "rejected")
        self.assertEqual(scenarios.classify_login(response(body=blocked)), "blocked")
        self.assertEqual(scenarios.classify_login(response(body=json.dumps({"components": []}))), "unexpected")
        self.assertEqual(scenarios.classify_login(response(status=419)), "unexpected (419)")


class Injection(unittest.TestCase):
    XSS = scenarios.PAYLOADS["Cross-site scripting"][0]

    def test_a_refusal_or_an_ordinary_page_is_fine(self):
        for status in (200, 404, 422):
            self.assertIsNone(scenarios.injection_problem("SQL injection", "' OR 1=1", response(status, "Not found")))

    def test_errors_delays_leaks_and_echoes_are_problems(self):
        self.assertEqual(scenarios.injection_problem("SQL injection", "x", response(500)), "error 500")
        self.assertEqual(scenarios.injection_problem("SQL injection", "x", response(elapsed=3.2)), "took 3.2 s")
        self.assertEqual(scenarios.injection_problem("SQL injection", "x", response(body="SQLSTATE[42601]")), "leaked SQLSTATE")
        self.assertEqual(scenarios.injection_problem("Path traversal", "x", response(body="root:x:0:0:root")), "leaked root:x:0:0")
        self.assertEqual(scenarios.injection_problem("Cross-site scripting", self.XSS, response(body=f"<p>{self.XSS}</p>")), "payload echoed unescaped")
        escaped = "&lt;script&gt;alert(&quot;bas&quot;)&lt;/script&gt;"
        self.assertIsNone(scenarios.injection_problem("Cross-site scripting", self.XSS, response(body=escaped)))

    def test_payloads_are_encoded_in_queries_and_kept_as_paths_in_paths(self):
        self.assertEqual(scenarios.injection_url("http://h", "/a?area={q}", "../x y"), "http://h/a?area=..%2Fx%20y")
        self.assertEqual(scenarios.injection_url("http://h", "/a/{p}", "../x y"), "http://h/a/../x%20y")


class Report(unittest.TestCase):
    def test_lists_every_check_and_the_result(self):
        checks = [
            scenarios.check("Injection", "SQL injection in the API", True, "answers: 422"),
            scenarios.check("Rate", "Refused with 429", False, "a|b"),
            scenarios.Check("AI", "Blocked at the edge", "skip", "no edge"),
        ]
        at = datetime(2026, 12, 6, 12, 0, tzinfo=timezone.utc)
        md = bas.to_markdown(bas.TARGETS["local"], None, at, at, 42, checks)
        self.assertIn("1 defence(s) did not react", md)
        self.assertIn("42 requests", md)
        self.assertIn("a\\|b", md)
        self.assertIn("➖ skip", md)
        self.assertNotIn("Round", md)


if __name__ == "__main__":
    unittest.main()
