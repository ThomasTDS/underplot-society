import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { authorized, MAX_LINES, parseAlert, rawEmail, WAF_EVENT_LIMIT, wafAlert, wafQuery, wafSummary } from "./alerts.mjs";

describe("parseAlert", () => {
  const alert = { environment: "staging", subject: "Account locked", lines: ["one", "two"] };

  it("accepts a server's alert", () => {
    assert.deepEqual(parseAlert(alert), alert);
  });

  it("refuses anything else", () => {
    for (const bad of [null, "text", { ...alert, environment: "dev" }, { ...alert, subject: " " }, { ...alert, lines: "x" }, { ...alert, lines: [1] }]) {
      assert.equal(parseAlert(bad), null, JSON.stringify(bad));
    }
  });

  it("keeps the subject on one plain line and trims what is too long", () => {
    const parsed = parseAlert({ ...alert, subject: "Lock\r\nBcc: x@y.z ção", lines: Array(100).fill("a\nb") });
    assert.equal(parsed.subject, "Lock Bcc: x@y.z o");
    assert.equal(parsed.lines.length, MAX_LINES);
    assert.equal(parsed.lines[0], "a b");
  });
});

describe("rawEmail", () => {
  it("builds a plain text message with no way to add headers", () => {
    const raw = rawEmail({ from: "alerts@example.com", to: "me@example.org", subject: "Hi\r\nBcc: x", lines: ["Olá"], date: new Date(0), id: "1" });
    assert.match(raw, /^From: Underplot alerts <alerts@example.com>\r\nTo: <me@example.org>\r\nSubject: Hi Bcc: x\r\n/);
    assert.match(raw, /Message-ID: <1@example.com>/);
    assert.match(raw, /\r\n\r\nOlá\r\n$/);
  });
});

describe("authorized", () => {
  const secret = "s".repeat(40);

  it("needs the exact secret as a bearer token", async () => {
    assert.equal(await authorized(`Bearer ${secret}`, secret), true);
    assert.equal(await authorized(`Bearer ${secret}x`, secret), false);
    assert.equal(await authorized(secret, secret), false);
    assert.equal(await authorized(null, secret), false);
  });

  it("refuses everything when the secret is missing or short", async () => {
    assert.equal(await authorized("Bearer ", ""), false);
    assert.equal(await authorized("Bearer short", "short"), false);
  });
});

describe("WAF events", () => {
  const events = (n, action, source, host) =>
    Array.from({ length: n }, () => ({ action, source, clientRequestHTTPHost: host }));
  const answer = {
    data: { viewer: { zones: [{ firewallEventsAdaptive: [
      ...events(70, "managed_challenge", "botFight", "admin.example.com"),
      ...events(250, "block", "firewallCustom", "example.com"),
    ] }] } },
  };

  it("adds up the groups", () => {
    const summary = wafSummary(answer);
    assert.equal(summary.total, 320);
    assert.deepEqual(summary.lines, [
      "250  block  by firewallCustom  on example.com",
      "70  managed_challenge  by botFight  on admin.example.com",
    ]);
  });

  it("says when the count stopped at the query's limit", () => {
    const full = { data: { viewer: { zones: [{ firewallEventsAdaptive: events(WAF_EVENT_LIMIT, "block", "waf", "example.com") }] } } };
    const summary = wafSummary(full);
    assert.equal(summary.total, WAF_EVENT_LIMIT);
    assert.equal(summary.lines.at(-1), `(at least ${WAF_EVENT_LIMIT}: the query stops there)`);
  });

  it("asks for single events, which a Free zone may read", () => {
    const { query } = wafQuery("zone", new Date("2026-12-20T12:00:00Z"));
    assert.match(query, /firewallEventsAdaptive\(/);
    assert.doesNotMatch(query, /Groups/);
  });

  it("alerts from the threshold only", () => {
    assert.equal(wafAlert(wafSummary(answer), 321), null);
    assert.match(wafAlert(wafSummary(answer), 300).subject, /320 requests stopped/);
  });

  it("fails loudly on an error, and finds nothing in an empty answer", () => {
    assert.throws(() => wafSummary({ errors: [{ message: "no access" }] }), /no access/);
    assert.deepEqual(wafSummary({ data: { viewer: { zones: [] } } }), { total: 0, lines: [] });
  });
});
