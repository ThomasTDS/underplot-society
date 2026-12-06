"""python -m unittest discover -s deploy/monitoring"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import security_alerts as sa  # noqa: E402

LOG = """\
  2026-12-06 16:52:01 /api/health .................................. ~ 0.16ms
[2026-12-06 16:58:07] production.WARNING: Security event: admin_login_throttled {"security_event":"admin_login_throttled","retry_after":42}
[2026-12-06 16:58:09] production.ERROR: Something else {"exception":"x"}
[2026-12-06 16:58:10] production.WARNING: Security event: admin_login_locked {"security_event":"admin_login_locked","account":"abc123def456"}
[2026-12-06 16:58:11] production.WARNING: Security event: admin_login_throttled {"security_event":"admin_login_throttled","retry_after":40}
"""


class ParseEvents(unittest.TestCase):
    def test_reads_only_security_events_with_their_context(self):
        events = sa.parse_events(LOG)
        self.assertEqual([e["event"] for e in events], ["admin_login_throttled", "admin_login_locked", "admin_login_throttled"])
        self.assertEqual(events[1], {"time": "2026-12-06 16:58:10", "event": "admin_login_locked", "context": {"account": "abc123def456"}})

    def test_a_line_that_only_looks_like_one_is_ignored(self):
        self.assertEqual(sa.parse_events("GET /?q=Security event: admin_login_locked {}"), [])


class Summary(unittest.TestCase):
    def test_sums_up_by_kind_and_names_locked_accounts(self):
        alert = sa.summary(sa.parse_events(LOG), "staging")
        self.assertEqual(alert["environment"], "staging")
        self.assertEqual(alert["subject"], "3 security events")
        self.assertIn("2 x Sign-in attempts were refused: more than 5 a minute from one address", alert["lines"])
        self.assertTrue(any("abc123def456" in line for line in alert["lines"]))

    def test_one_kind_is_its_own_subject_and_dropped_events_are_counted(self):
        events = [e for e in sa.parse_events(LOG) if e["event"] == "admin_login_locked"]
        alert = sa.summary(events, "production", dropped=7)
        self.assertEqual(alert["subject"], sa.DESCRIPTIONS["admin_login_locked"])
        self.assertTrue(any("7 earlier event(s)" in line for line in alert["lines"]))


class Decide(unittest.TestCase):
    EVENT = {"time": "t", "event": "burst_4xx", "context": {}}

    def test_sends_at_once_then_waits_out_the_cooldown(self):
        to_send, state = sa.decide({}, [self.EVENT], now=10_000)
        self.assertEqual(to_send, [self.EVENT])
        self.assertEqual(state["pending"], [])

        to_send, state = sa.decide(state, [self.EVENT, self.EVENT], now=10_000 + 60)
        self.assertEqual(to_send, [])
        self.assertEqual(len(state["pending"]), 2)

        to_send, state = sa.decide(state, [], now=10_000 + sa.COOLDOWN)
        self.assertEqual(len(to_send), 2)

    def test_nothing_new_sends_nothing(self):
        self.assertEqual(sa.decide({}, [], now=10_000)[0], [])

    def test_a_long_attack_is_counted_not_stored(self):
        state = {"last_sent": 10_000}
        _, state = sa.decide(state, [self.EVENT] * (sa.MAX_PENDING + 25), now=10_001)
        self.assertEqual(len(state["pending"]), sa.MAX_PENDING)
        self.assertEqual(state["dropped"], 25)
        to_send, state = sa.decide(state, [], now=10_000 + sa.COOLDOWN)
        self.assertEqual(state["sent_dropped"], 25)
        self.assertEqual(state["dropped"], 0)


class ReadEnv(unittest.TestCase):
    def test_reads_key_value_lines(self):
        path = Path(__file__).with_name("_test_alerts.env")
        path.write_text('# comment\nALERT_URL="https://x.workers.dev/alert"\nENVIRONMENT=staging\n', encoding="utf-8")
        try:
            self.assertEqual(sa.read_env(path), {"ALERT_URL": "https://x.workers.dev/alert", "ENVIRONMENT": "staging"})
        finally:
            path.unlink()


if __name__ == "__main__":
    unittest.main()
