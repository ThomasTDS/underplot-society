// The alert Worker's logic, without Cloudflare's runtime, so it can be tested with
// node --test (alerts.test.mjs). worker.mjs wires it to email and the schedule.

/** At most this much of an alert is mailed: an alert is a summary, not a log. */
export const MAX_LINES = 40;
const MAX_LINE = 300;

/** An alert posted by a server: { environment, subject, lines }, checked and trimmed. */
export function parseAlert(body) {
  if (!body || typeof body !== "object") return null;
  const { environment, subject, lines } = body;
  if (!["staging", "production"].includes(environment)) return null;
  if (typeof subject !== "string" || subject.trim() === "") return null;
  if (!Array.isArray(lines) || !lines.every((line) => typeof line === "string")) return null;
  return {
    environment,
    subject: asciiLine(subject).slice(0, 120),
    lines: lines.slice(0, MAX_LINES).map((line) => line.replace(/[\r\n]+/g, " ").slice(0, MAX_LINE)),
  };
}

/** Subjects stay plain ASCII on one line: nothing to encode, no header injection. */
function asciiLine(text) {
  return text.replace(/[^\x20-\x7e]+/g, " ").replace(/ {2,}/g, " ").trim();
}

/** The raw message for EmailMessage: plain text, UTF-8. */
export function rawEmail({ from, to, subject, lines, date = new Date(), id = crypto.randomUUID() }) {
  const domain = from.split("@")[1];
  return [
    `From: Underplot alerts <${from}>`,
    `To: <${to}>`,
    `Subject: ${asciiLine(subject)}`,
    `Date: ${date.toUTCString()}`,
    `Message-ID: <${id}@${domain}>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    ...lines,
    "",
  ].join("\r\n");
}

/** Whether the Authorization header carries the secret, compared in constant time. */
export async function authorized(header, secret) {
  if (!secret || secret.length < 32 || typeof header !== "string" || !header.startsWith("Bearer ")) return false;
  const digest = async (text) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  const [given, expected] = await Promise.all([digest(header.slice(7)), digest(secret)]);
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= given[i] ^ expected[i];
  return difference === 0;
}

/**
 * The most events one query asks for: well above the alert's threshold (300 an hour),
 * and small enough for a Free zone's page size, which the docs do not state.
 */
export const WAF_EVENT_LIMIT = 1000;

/**
 * The GraphQL query for the zone's WAF events since a time, one row per event.
 * On a Free zone, the grouped dataset (firewallEventsAdaptiveGroups) answers
 * "does not have access to the path"; the list of events is open to every plan,
 * so the Worker counts them itself.
 */
export function wafQuery(zoneId, since) {
  return {
    query: `query ($zone: String!, $since: Time!) {
      viewer { zones(filter: { zoneTag: $zone }) {
        firewallEventsAdaptive(limit: ${WAF_EVENT_LIMIT}, filter: { datetime_geq: $since }, orderBy: [datetime_DESC]) {
          action source clientRequestHTTPHost
        }
      } }
    }`,
    variables: { zone: zoneId, since: since.toISOString() },
  };
}

/** The WAF events of a GraphQL answer: total, and the events grouped as lines, most first. */
export function wafSummary(answer) {
  if (answer?.errors?.length) throw new Error(`GraphQL: ${answer.errors.map((e) => e.message).join("; ")}`);
  const events = answer?.data?.viewer?.zones?.[0]?.firewallEventsAdaptive ?? [];
  const groups = new Map();
  for (const e of events) {
    const line = `${e.action}  by ${e.source}  on ${e.clientRequestHTTPHost}`;
    groups.set(line, (groups.get(line) ?? 0) + 1);
  }
  const lines = [...groups].sort((a, b) => b[1] - a[1]).map(([line, count]) => `${count}  ${line}`);
  // At the limit, there may be more: the count is a floor, and says so.
  if (events.length >= WAF_EVENT_LIMIT) lines.push(`(at least ${WAF_EVENT_LIMIT}: the query stops there)`);
  return { total: events.length, lines };
}

/** The alert for an hour of WAF events, or null below the threshold. */
export function wafAlert({ total, lines }, threshold) {
  if (total < threshold) return null;
  return {
    subject: `WAF: ${total} requests stopped in the last hour`,
    lines: [
      `Cloudflare stopped ${total} requests in the last hour (alert from ${threshold}).`,
      "Usually a scanner or a bot; check that the site still answers and look at Security > Events.",
      "",
      "Count  action  by rule  on host:",
      ...lines,
    ],
  };
}
