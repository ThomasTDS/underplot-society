// The visual regression in the browser CI uses (the official Playwright image, Ubuntu
// 24.04, as CI's runner), against a fresh stack of its own with only the seeded content.
// Its screenshots match CI's, so new reference images are made here instead of in CI.
//
//   node scripts/visual-docker.mjs           compare the pages with the reference images
//   node scripts/visual-docker.mjs --update  write new reference images, for the pages that changed
//   --keep                                   leave the stack running for the next run
//
// The stack is its own Compose project (underplot-visual), on the usual ports: stop the
// usual stack first (docker compose stop). Needs `npm ci` here and Docker running.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const e2e = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(e2e, "..");
const PROJECT = "underplot-visual";
const args = process.argv.slice(2);
const update = args.includes("--update");
const keep = args.includes("--keep");

// The image of the Playwright version installed here, so its browser is the one expected.
const { version } = JSON.parse(readFileSync(join(e2e, "node_modules", "@playwright", "test", "package.json"), "utf8"));
const image = `mcr.microsoft.com/playwright:v${version}-noble`;

function docker(...command) {
  return spawnSync("docker", command, { cwd: root, stdio: "inherit" }).status ?? 1;
}

function stop(status) {
  if (!keep) docker("compose", "-p", PROJECT, "down", "--volumes");
  process.exit(status);
}

if (docker("compose", "-p", PROJECT, "up", "--build", "--detach", "--wait") !== 0) {
  console.error("The stack did not start. Is the usual one running on the same ports? Stop it: docker compose stop");
  stop(1);
}
for (const seeder of ["SampleContentSeeder", "XssProbeSeeder", "PartialTranslationSeeder"]) {
  if (docker("compose", "-p", PROJECT, "exec", "-T", "backend", "php", "artisan", "db:seed", `--class=${seeder}`, "--force", "--no-interaction") !== 0) stop(1);
}

// Inside the frontend container's network: the site is at 127.0.0.1:3000, as in CI, and
// the API at backend:8000. The content is seeded above, so the tests do not seed it.
const status = docker(
  "run", "--rm",
  "--network", `container:${PROJECT}-frontend-1`,
  "-v", `${root}:/repo`,
  "-w", "/repo/e2e",
  "-e", "E2E_SUITE=visual",
  "-e", "E2E_SEED=0",
  "-e", "E2E_API_URL=http://backend:8000",
  image,
  "node", "node_modules/@playwright/test/cli.js", "test", "--reporter=list",
  ...(update ? ["--update-snapshots=changed"] : []),
);
stop(status);
