// Trivy against the images the stack runs, and the Dockerfiles that build them.
//   node scripts/trivy.mjs            run the scans, then check the findings
//   node scripts/trivy.mjs --no-scan  only check the reports already in reports/trivy/
//
// The images are the ones compose.yaml names: the stack must be built first
// (docker compose up --build). Each scan runs in a throwaway Trivy container:
// - every image: vulnerabilities in its system and language packages, and secrets;
// - the Dockerfiles: misconfigurations.
// Only HIGH and CRITICAL findings are reported. Then fails on any one that blocks
// (scripts/lib/trivy-findings.mjs) and is not in trivy/accepted.json, and writes
// the findings to the CI job summary.
import { spawnSync } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluate, toMarkdown } from "./lib/trivy-findings.mjs";

// Versions are adopted at least 14 days after release; pinned by digest.
const IMAGE = "ghcr.io/aquasecurity/trivy:0.76.2@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb";

const e2e = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = resolve(e2e, "..");
const out = join(e2e, "reports", "trivy");

const DOCKERFILES = ["backend/Dockerfile", "frontend/Dockerfile"];
const images = [...new Set([...readFileSync(join(root, "compose.yaml"), "utf8").matchAll(/^\s*image:\s*(\S+)\s*$/gm)].map((m) => m[1]))];
const fileName = (scan) => `${scan.replace(/[^\w.-]+/g, "-")}.json`;
const scans = [...images, "config"];

// The vulnerability database is kept between runs in a Docker volume.
const common = ["run", "--rm", "-v", `${out}:/out`, "-v", "trivy-cache:/root/.cache"];
const options = (scan) => ["--quiet", "--severity", "HIGH,CRITICAL", "--format", "json", "--output", `/out/${fileName(scan)}`];

function trivy(scan, args) {
  console.log(`== Trivy: ${scan}`);
  const run = spawnSync("docker", [...common, ...args], { stdio: "inherit" });
  if (run.status !== 0) {
    console.error(`Trivy ${scan} scan did not complete (exit ${run.status}).`);
    process.exit(1);
  }
}

if (!process.argv.includes("--no-scan")) {
  mkdirSync(out, { recursive: true });
  chmodSync(out, 0o777);
  for (const image of images) {
    trivy(image, ["-v", "/var/run/docker.sock:/var/run/docker.sock", IMAGE, "image", "--scanners", "vuln,secret", ...options(image), image]);
  }
  // Only the Dockerfiles are mounted: walking the whole repository, dependencies
  // included, takes minutes for nothing.
  const mounts = DOCKERFILES.flatMap((file) => ["-v", `${join(root, file)}:/src/${file}:ro`]);
  trivy("config", [...mounts, IMAGE, "config", ...options("config"), "/src"]);
}

const reports = {};
for (const scan of scans) {
  const file = join(out, fileName(scan));
  if (!existsSync(file)) {
    console.error(`Missing ${file}: run the scans first.`);
    process.exit(1);
  }
  reports[scan] = JSON.parse(readFileSync(file, "utf8"));
}

const { accepted } = JSON.parse(readFileSync(join(e2e, "trivy", "accepted.json"), "utf8"));
const findings = evaluate(reports, accepted);
const markdown = toMarkdown(findings);
console.log(markdown);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
process.exit(findings.blocking.length > 0 ? 1 : 0);
