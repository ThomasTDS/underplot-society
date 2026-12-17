import { connect, type Socket } from "node:net";
import { expect, test } from "@playwright/test";
import { HealthApi } from "../../api/HealthApi";
import { API_URL } from "../../playwright.config";
import { canReachBackend, tinker } from "../../support/backend";

/**
 * The backend's front server (backend/docker/Caddyfile) waits for slow clients, so
 * they do not hold PHP's few threads. Run only against the local stack
 * (docs/security/testing-scope.md).
 */

/** Twice the PHP threads, so they would all be taken if each client held one. */
const CLIENTS = 16;

/** Sends the start of a request body and leaves the rest pending. */
function sendUnfinished(path: string): Promise<Socket> {
  const { hostname, port } = new URL(API_URL);
  return new Promise((resolve, reject) => {
    const socket = connect(Number(port), hostname, () => {
      socket.write(
        `POST ${path} HTTP/1.1\r\nHost: ${hostname}:${port}\r\nAccept: application/json\r\n` +
          "Content-Type: application/x-www-form-urlencoded\r\nContent-Length: 1000\r\n\r\na=1",
        () => resolve(socket),
      );
    });
    socket.on("error", reject);
  });
}

test.describe("slow clients", () => {
  test.skip(!canReachBackend, "needs the local Docker stack");
  test.describe.configure({ mode: "default" });

  for (const { name, path } of [
    { name: "an ordinary request", path: "/api/health" },
    { name: "an upload", path: "/livewire-test/upload-file" },
    { name: "a form update in the panel", path: "/livewire-test/update" },
  ]) {
    test(`the API keeps answering while ${CLIENTS} clients leave ${name} unfinished`, async ({ request }) => {
      const sockets = await Promise.all(Array.from({ length: CLIENTS }, () => sendUnfinished(path)));
      try {
        // Time for the requests to reach PHP, if the front server let them through.
        await new Promise((resolve) => setTimeout(resolve, 1_000));

        const { response, elapsedMs } = await new HealthApi(request).timedCheck();

        expect(response.status()).toBe(200);
        expect(elapsedMs, `answered in ${Math.round(elapsedMs)} ms`).toBeLessThan(5_000);
      } finally {
        for (const socket of sockets) socket.destroy();
      }
    });
  }

  test("a body over 1 MB is refused outside the panel's uploads", async ({ request }) => {
    const response = await request.post("/api/health", { data: Buffer.alloc(1_500_000, "a") });

    expect(response.status()).toBe(413);
  });

  // A walkthrough's form carries its three texts on every update, more than 1 MB.
  test("the panel's form updates may carry up to 5 MB, and no more", async ({ request }) => {
    const path = tinker("echo Livewire\\Livewire::getUpdateUri();");
    const body = (bytes: number) => Buffer.from(JSON.stringify({ components: [{ snapshot: "a".repeat(bytes), updates: {}, calls: [] }] }));

    const accepted = await request.post(path, { headers: { "Content-Type": "application/json" }, data: body(4_500_000) });
    expect(accepted.status(), "passes the front server; PHP refuses the made-up form").not.toBe(413);

    const refused = await request.post(path, { headers: { "Content-Type": "application/json" }, data: body(5_500_000) });
    expect(refused.status()).toBe(413);
  });

  test("the panel still receives an image of 5 MB", async ({ request }) => {
    const url = tinker("echo (new Livewire\\Features\\SupportFileUploads\\GenerateSignedUploadUrl)->forLocal();");
    // The sign-in page starts a session, and with it the token that a form must send.
    await request.get("/admin/login");
    const { cookies } = await request.storageState();
    const token = decodeURIComponent(cookies.find(({ name }) => name === "XSRF-TOKEN")?.value ?? "");

    const { pathname, search } = new URL(url, API_URL);
    const response = await request.post(`${pathname}${search}`, {
      headers: { Accept: "application/json", "X-XSRF-TOKEN": token },
      multipart: { "files[]": { name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(5 * 1024 * 1024, 1) } },
    });

    expect(response.status(), await response.text()).toBe(200);
    expect((await response.json()).paths).toHaveLength(1);
  });

  test("answers carry no trace of the servers behind them", async ({ request }) => {
    const headers = (await new HealthApi(request).check()).headers();

    for (const name of ["host", "server", "via", "x-powered-by"]) expect(headers[name], name).toBeUndefined();
  });
});
