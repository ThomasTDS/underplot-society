// Reads ZAP's JSON reports: the alerts of medium or high risk that are not in the
// accepted list (zap/accepted.json). Risk codes: 0 informational, 1 low, 2 medium,
// 3 high.

export const BLOCKING_RISK = 2;
const RISK = ["Informational", "Low", "Medium", "High"];

/** Every alert of a report, flattened, with the scan it came from. */
export function alertsOf(report, scan) {
  return (report.site ?? []).flatMap((site) =>
    (site.alerts ?? []).map((alert) => ({
      scan,
      pluginId: String(alert.pluginid),
      name: alert.alert,
      risk: Number(alert.riskcode),
      uris: (alert.instances ?? []).map((instance) => instance.uri),
    })),
  );
}

/** Whether an accepted entry covers the alert: plugin, name, and every instance's URL. */
export function isAccepted(alert, entry) {
  return (
    entry.pluginId === alert.pluginId &&
    new RegExp(entry.alert).test(alert.name) &&
    alert.uris.length > 0 &&
    alert.uris.every((uri) => new RegExp(entry.uri).test(uri))
  );
}

/** The findings of a set of reports ({ scan: report }) against the accepted list. */
export function evaluate(reports, accepted) {
  const alerts = Object.entries(reports).flatMap(([scan, report]) => alertsOf(report, scan));
  const serious = alerts.filter((a) => a.risk >= BLOCKING_RISK);
  return {
    blocking: serious.filter((a) => !accepted.some((entry) => isAccepted(a, entry))),
    accepted: serious.filter((a) => accepted.some((entry) => isAccepted(a, entry))),
    others: alerts.filter((a) => a.risk < BLOCKING_RISK),
  };
}

/** The findings as Markdown, for the CI job summary. */
export function toMarkdown({ blocking, accepted, others }) {
  const row = (a) => `| ${RISK[a.risk] ?? a.risk} | ${a.name} (${a.pluginId}) | ${a.scan} | ${a.uris.length} | \`${a.uris[0] ?? ""}\` |`;
  const table = (alerts) => ["| Risk | Alert | Scan | URLs | First URL |", "|---|---|---|---|---|", ...alerts.map(row)];
  const lines = ["## ZAP scan", ""];
  lines.push(blocking.length === 0 ? "No new alert of medium or high risk." : `${blocking.length} alert(s) of medium or high risk to fix, or to accept with a reason in e2e/zap/accepted.json:`);
  if (blocking.length > 0) lines.push("", ...table(blocking));
  if (accepted.length > 0) lines.push("", `Accepted (${accepted.length}), see e2e/zap/accepted.json:`, "", ...table(accepted));
  if (others.length > 0) lines.push("", `Low and informational (${others.length}):`, "", ...table(others));
  return lines.join("\n") + "\n";
}
