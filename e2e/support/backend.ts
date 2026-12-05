// The local Docker stack's backend, for the tests that set up or read data the way
// the admin panel does. Only usable against the local stack (not with E2E_SEED=0).
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const REPO_ROOT = join(__dirname, "..", "..");

/** Whether the tests may touch the backend directly: the local stack, database up. */
export const canReachBackend = process.env.E2E_SEED !== "0" && process.env.E2E_DB_DOWN !== "1";

/** Runs an artisan command in the backend container and returns its output. */
export function artisan(...args: string[]): string {
  return execFileSync("docker", ["compose", "exec", "-T", "backend", "php", "artisan", ...args], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  }).trim();
}

/** Runs PHP in the app (tinker) and returns the last line it prints. */
export function tinker(code: string): string {
  return artisan("tinker", `--execute=${code}`).split("\n").at(-1)!.trim();
}
