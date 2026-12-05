// Reports flaky and quarantined tests from the JSON reports CI writes to reports/
// (see playwright.config.ts), in the job summary and on the console. Fails when a
// quarantined test breaks the rules (no issue, no deadline, deadline passed), so a
// quarantine cannot be forgotten.
//   node scripts/flaky-report.mjs [reports folder]
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { analyse, toMarkdown } from "./lib/flakiness.mjs";

const dir = process.argv[2] ?? "reports";
if (!existsSync(dir)) {
  console.error(`No reports in ${dir}: run the tests with CI=1 first.`);
  process.exit(1);
}

const reports = Object.fromEntries(
  readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => [basename(name, ".json"), JSON.parse(readFileSync(join(dir, name), "utf8"))]),
);
const findings = analyse(reports, new Date().toISOString().slice(0, 10));
const markdown = toMarkdown(findings);

console.log(markdown);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);

const broken = findings.quarantined.filter((t) => t.problems.length > 0);
for (const t of broken) console.error(`Quarantine rules: ${t.title} (${t.location}) ${t.problems.join("; ")}.`);
process.exit(broken.length > 0 ? 1 : 0);
