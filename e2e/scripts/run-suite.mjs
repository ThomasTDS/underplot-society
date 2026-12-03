// Runs one suite: `node scripts/run-suite.mjs smoke` or `... regression`, with any
// extra Playwright arguments after it. The same on every OS (no shell variables).
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const [suite, ...args] = process.argv.slice(2);
if (suite !== "smoke" && suite !== "regression") {
  console.error("Usage: node scripts/run-suite.mjs smoke|regression [playwright arguments]");
  process.exit(2);
}

const playwrightCli = createRequire(import.meta.url).resolve("@playwright/test/cli");
const run = spawnSync(process.execPath, [playwrightCli, "test", ...args], {
  stdio: "inherit",
  env: { ...process.env, E2E_SUITE: suite },
});
process.exit(run.status ?? 1);
