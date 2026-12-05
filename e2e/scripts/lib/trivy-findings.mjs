// Reads Trivy's JSON reports: the findings that block, against the accepted list
// (trivy/accepted.json). Every report holds only HIGH and CRITICAL findings.
// - A vulnerability blocks when a fixed version exists; one with no fix yet is listed.
// - A secret or a misconfiguration always blocks.
// Unless an accepted entry, still in date, covers it.

/** Every finding of a report, flattened, with the scan it came from. */
export function findingsOf(report, scan) {
  return (report.Results ?? []).flatMap((result) => {
    const base = { scan, target: result.Target };
    return [
      ...(result.Vulnerabilities ?? []).map((v) => ({
        ...base,
        kind: "vulnerability",
        id: v.VulnerabilityID,
        package: v.PkgName,
        installed: v.InstalledVersion,
        fixed: v.FixedVersion ?? "",
        severity: v.Severity,
      })),
      ...(result.Secrets ?? []).map((s) => ({ ...base, kind: "secret", id: s.RuleID, package: "", installed: `line ${s.StartLine}`, fixed: "", severity: s.Severity })),
      ...(result.Misconfigurations ?? [])
        .filter((m) => m.Status === "FAIL")
        .map((m) => ({ ...base, kind: "misconfiguration", id: m.ID, package: "", installed: m.Title, fixed: "", severity: m.Severity })),
    ];
  });
}

/** Whether an entry is past its "until" date (YYYY-MM-DD, the last day it applies). */
export function isExpired(entry, today) {
  return Boolean(entry.until) && entry.until < today;
}

/** Whether an accepted entry covers a finding: scan, id, and target and package when given. */
export function isAccepted(finding, entry) {
  const matches = (pattern, value) => pattern === undefined || new RegExp(pattern).test(value);
  return (
    new RegExp(entry.scan).test(finding.scan) &&
    new RegExp(entry.id).test(finding.id) &&
    matches(entry.target, finding.target) &&
    matches(entry.package, finding.package)
  );
}

/** The findings of a set of reports ({ scan: report }) against the accepted list. */
export function evaluate(reports, accepted, today = new Date().toISOString().slice(0, 10)) {
  const all = Object.entries(reports).flatMap(([scan, report]) => findingsOf(report, scan));
  const inDate = accepted.filter((entry) => !isExpired(entry, today));
  const covered = (f) => inDate.some((entry) => isAccepted(f, entry));
  const serious = all.filter((f) => f.kind !== "vulnerability" || f.fixed !== "");
  return {
    blocking: serious.filter((f) => !covered(f)),
    accepted: serious.filter(covered),
    unfixed: all.filter((f) => f.kind === "vulnerability" && f.fixed === ""),
    expired: accepted.filter((entry) => isExpired(entry, today)),
  };
}

/** The findings as Markdown, for the CI job summary. */
export function toMarkdown({ blocking, accepted, unfixed, expired }) {
  const row = (f) => `| ${f.severity} | ${f.kind} | ${f.id} | ${f.scan} | ${f.target} | ${f.package} ${f.installed} | ${f.fixed} |`;
  const table = (findings) => ["| Severity | Kind | Id | Scan | Target | Found | Fixed in |", "|---|---|---|---|---|---|---|", ...findings.map(row)];
  const lines = ["## Trivy scan", ""];
  lines.push(
    blocking.length === 0
      ? "No new finding to fix."
      : `${blocking.length} finding(s) to fix, or to accept with a reason in e2e/trivy/accepted.json:`,
  );
  if (blocking.length > 0) lines.push("", ...table(blocking));
  if (expired.length > 0) {
    lines.push("", "Accepted entries past their date, which no longer apply:", "");
    lines.push(...expired.map((entry) => `- \`${entry.scan}\` \`${entry.id}\` (until ${entry.until}): ${entry.reason}`));
  }
  if (accepted.length > 0) lines.push("", `Accepted (${accepted.length}), see e2e/trivy/accepted.json:`, "", ...table(accepted));
  if (unfixed.length > 0) lines.push("", `No fixed version yet (${unfixed.length}), not blocking:`, "", ...table(unfixed));
  return lines.join("\n") + "\n";
}
