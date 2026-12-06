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

/** The GraphQL query for the zone's WAF events since a time, grouped. */
export function wafQuery(zoneId, since) {
  return {
    query: `query ($zone: String!, $since: Time!) {
      viewer { zones(filter: { zoneTag: $zone }) {
        firewallEventsAdaptiveGroups(limit: 50, filter: { datetime_geq: $since }, orderBy: [count_DESC]) {
          count
          dimensions { action source clientRequestHTTPHost }
        }
      } }
    }`,
    variables: { zone: zoneId, since: since.toISOString() },
  };
}

/** The WAF events of a GraphQL answer: total, and the groups as lines. */
export function wafSummary(answer) {
  if (answer?.errors?.length) throw new Error(`GraphQL: ${answer.errors.map((e) => e.message).join("; ")}`);
  const groups = answer?.data?.viewer?.zones?.[0]?.firewallEventsAdaptiveGroups ?? [];
  const total = groups.reduce((sum, g) => sum + g.count, 0);
  const lines = groups.map((g) => `${g.count}  ${g.dimensions.action}  by ${g.dimensions.source}  on ${g.dimensions.clientRequestHTTPHost}`);
  return { total, lines };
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
