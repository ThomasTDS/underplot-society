import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReleaseTime } from "./ReleaseTime";

const labels = { timeZone: "Brasília time", localTime: "your time" };
const release = "2026-12-19T11:00:00+00:00";

/** The reader's browser reports this time zone. */
function inZone(timeZone: string) {
  const real = Intl.DateTimeFormat.prototype.resolvedOptions;
  vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockImplementation(function (this: Intl.DateTimeFormat) {
    return { ...real.call(this), timeZone };
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ReleaseTime", () => {
  it("shows the reader's own time when it differs from Brasília's", () => {
    inZone("America/New_York");
    render(<ReleaseTime iso={release} lang="en" labels={labels} />);
    const time = screen.getByText("12/19/2026 at 6 AM (your time)");
    expect(time.getAttribute("datetime")).toBe(release);
  });

  it("keeps Brasília for a reader in Brasília", () => {
    inZone("America/Sao_Paulo");
    render(<ReleaseTime iso={release} lang="pt-br" labels={labels} />);
    expect(screen.getByText("19/12/2026 às 8h (Brasília time)")).toBeTruthy();
  });
});
