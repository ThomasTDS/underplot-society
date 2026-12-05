// OWASP ZAP against the local stack (docs/security/testing-scope.md: local only).
//   node scripts/zap.mjs            run the scans, then check the alerts
//   node scripts/zap.mjs --no-scan  only check the reports already in reports/zap/
//
// Three scans, each in a throwaway ZAP container:
// - site: baseline (spider plus passive rules) of the public site;
// - admin: baseline of the admin panel's sign-in page;
// - api: active scan of every operation in backend/openapi.json.
// Then fails if any alert of medium or high risk is not in zap/accepted.json, and
// writes the findings to the CI job summary.
import { spawnSync } from "node:child_process";
import { appendFileSync, chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluate, toMarkdown } from "./lib/zap-alerts.mjs";

// Versions are adopted at least 14 days after release; pinned by digest.
const IMAGE = "ghcr.io/zaproxy/zaproxy:2.17.0@sha256:9624669db72f54d86c4b46a7064518bd9bf79d8c61a4c31befa9923489f328af";

const e2e = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(e2e, "reports", "zap");

// On Linux (CI) the container shares the host's network; Docker Desktop reaches
// the host by name instead.
const linux = process.platform === "linux";
const host = linux ? "127.0.0.1" : "host.docker.internal";
const network = linux ? ["--network", "host"] : [];

const scans = {
  site: ["zap-baseline.py", "-t", `http://${host}:3000/en`, "-m", "2"],
  admin: ["zap-baseline.py", "-t", `http://${host}:8000/admin/login`, "-m", "1"],
  api: ["zap-api-scan.py", "-t", "/zap/wrk/openapi.json", "-f", "openapi", "-O", `http://${host}:8000/api`],
};

if (!process.argv.includes("--no-scan")) {
  mkdirSync(out, { recursive: true });
  // ZAP runs as its own user inside the container and writes its reports here.
  chmodSync(out, 0o777);
  copyFileSync(join(e2e, "..", "backend", "openapi.json"), join(out, "openapi.json"));

  for (const [name, command] of Object.entries(scans)) {
    console.log(`== ZAP: ${name}`);
    const run = spawnSync(
      "docker",
      ["run", "--rm", ...network, "-v", `${out}:/zap/wrk:rw`, IMAGE, ...command, "-J", `${name}.json`, "-I"],
      { stdio: "inherit" },
    );
    // 0: done; 1 and 2: rules failed or warned (judged below); 3 or more: ZAP itself failed.
    if (run.status === null || run.status >= 3) {
      console.error(`ZAP ${name} scan did not complete (exit ${run.status}).`);
      process.exit(1);
    }
  }
}

const reports = {};
for (const name of Object.keys(scans)) {
  const file = join(out, `${name}.json`);
  if (!existsSync(file)) {
    console.error(`Missing ${file}: run the scans first.`);
    process.exit(1);
  }
  reports[name] = JSON.parse(readFileSync(file, "utf8"));
}

const { accepted } = JSON.parse(readFileSync(join(e2e, "zap", "accepted.json"), "utf8"));
const findings = evaluate(reports, accepted);
const markdown = toMarkdown(findings);
console.log(markdown);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
process.exit(findings.blocking.length > 0 ? 1 : 0);
