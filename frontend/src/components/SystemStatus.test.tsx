import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getMessages } from "@/i18n/dictionaries";
import { SystemStatus } from "./SystemStatus";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/api-status", () => ({ getApiStatus: async () => "operational" }));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const labels = getMessages("en").status;

async function renderStatus() {
  // An async server component: resolve it, then render what it returns (the inner
  // status too, so the test does not depend on Suspense).
  const tree = await SystemStatus({ labels });
  if (tree) render(tree);
  return tree;
}

describe("SystemStatus", () => {
  it("is left out of the production site, the one search engines index", async () => {
    vi.stubEnv("SITE_URL", "https://underplotsociety.com.br");
    vi.stubEnv("SITE_INDEXING", "on");
    expect(await renderStatus()).toBeNull();
  });

  it("shows on the local stack, which is indexable to test production's tags", async () => {
    vi.stubEnv("SITE_URL", "http://127.0.0.1:3000");
    vi.stubEnv("SITE_INDEXING", "on");
    await renderStatus();
    expect(screen.getByRole("region", { name: labels.heading })).toBeTruthy();
  });

  it("shows on staging", async () => {
    vi.stubEnv("SITE_URL", "https://staging.underplotsociety.com.br");
    vi.stubEnv("SITE_INDEXING", "");
    await renderStatus();
    expect(screen.getByRole("region", { name: labels.heading })).toBeTruthy();
  });
});
