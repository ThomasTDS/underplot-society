// Reads Playwright JSON reports: which tests passed only on a retry (flaky), and
// whether every quarantined test follows the rules (see the README):
// an "issue" annotation with the issue's URL, and an "until" date at most
// MAX_QUARANTINE_DAYS ahead that has not passed.

export const MAX_QUARANTINE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const ISSUE_URL = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Every test of a report, flattened: one entry per test and project. */
export function testsOf(report, run) {
  const out = [];
  const walk = (suite, path) => {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        out.push({
          run,
          title: [...path, spec.title].join(" › "),
          location: `${spec.file}:${spec.line}`,
          project: test.projectName,
          tags: spec.tags ?? [],
          status: test.status, // expected, unexpected, flaky or skipped
          annotations: test.annotations ?? [],
        });
      }
    }
    for (const child of suite.suites ?? []) walk(child, child.title ? [...path, child.title] : path);
  };
  for (const suite of report.suites ?? []) walk(suite, []);
  return out;
}

/** Problems with a quarantined test's paperwork, as sentences; empty when it is in order. */
export function quarantineProblems(test, today) {
  const note = (type) => test.annotations.find((a) => a.type === type)?.description;
  const problems = [];
  const issue = note("issue");
  if (!issue || !ISSUE_URL.test(issue)) problems.push("needs an issue annotation with the issue's URL");

  const until = note("until");
  if (!until || !DATE.test(until) || Number.isNaN(Date.parse(until))) {
    problems.push("needs an until annotation with a date (YYYY-MM-DD)");
  } else {
    const days = (Date.parse(until) - Date.parse(today)) / DAY_MS;
    if (days < 0) problems.push(`its deadline passed on ${until}: fix it or delete it`);
    else if (days > MAX_QUARANTINE_DAYS) problems.push(`its deadline ${until} is more than ${MAX_QUARANTINE_DAYS} days away`);
  }
  return problems;
}

/** The findings of a set of reports ({ run: report }), on a given day (YYYY-MM-DD). */
export function analyse(reports, today) {
  const tests = Object.entries(reports).flatMap(([run, report]) => testsOf(report, run));
  const quarantined = tests.filter((t) => t.tags.includes("quarantine"));
  return {
    flaky: tests.filter((t) => t.status === "flaky" && !t.tags.includes("quarantine")),
    quarantined: quarantined.map((t) => ({ ...t, problems: quarantineProblems(t, today) })),
  };
}

const OUTCOME = { expected: "passed", unexpected: "failed", flaky: "flaky", skipped: "skipped" };

/** The findings as Markdown, for the CI job summary. */
export function toMarkdown({ flaky, quarantined }) {
  const lines = ["## Test stability", ""];
  if (flaky.length === 0) {
    lines.push("No test needed a retry.");
  } else {
    lines.push(`${flaky.length} test(s) passed only on a retry. Fix them, or quarantine them (see e2e/README.md).`, "");
    lines.push("| Test | Where | Run |", "|---|---|---|");
    for (const t of flaky) lines.push(`| ${t.title} (${t.project}) | \`${t.location}\` | ${t.run} |`);
  }
  lines.push("");
  if (quarantined.length === 0) {
    lines.push("No test in quarantine.");
  } else {
    lines.push("| Quarantined test | Issue | Until | Last run | Problems |", "|---|---|---|---|---|");
    for (const t of quarantined) {
      const note = (type) => t.annotations.find((a) => a.type === type)?.description ?? "";
      lines.push(`| ${t.title} (\`${t.location}\`) | ${note("issue")} | ${note("until")} | ${OUTCOME[t.status] ?? t.status} | ${t.problems.join("; ")} |`);
    }
  }
  return lines.join("\n") + "\n";
}
