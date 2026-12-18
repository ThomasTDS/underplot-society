import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SEEN_KEY, SurveyMark } from "./SurveyMark";

function renderMark(surveyId = 7) {
  return render(
    <>
      <button type="button">
        Survey
        <SurveyMark surveyId={surveyId} noteId="note" label="new" />
      </button>
      <section id="note" />
    </>,
  );
}

function open() {
  const event = new Event("toggle") as Event & { newState: string };
  Object.defineProperty(event, "newState", { value: "open" });
  act(() => {
    document.getElementById("note")!.dispatchEvent(event);
  });
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("SurveyMark", () => {
  it("marks a survey the reader has not opened, for screen readers too", () => {
    renderMark();
    expect(screen.getByText("!")).toBeTruthy();
    expect(screen.getByRole("button").textContent).toBe("Survey!, new");
  });

  it("goes away once the note opens, and stays away for that survey", () => {
    renderMark();
    open();
    expect(screen.queryByText("!")).toBeNull();
    expect(localStorage.getItem(SEEN_KEY)).toBe("7");

    cleanup();
    renderMark();
    expect(screen.queryByText("!")).toBeNull();
  });

  it("comes back for a new survey", () => {
    localStorage.setItem(SEEN_KEY, "7");
    renderMark(8);
    expect(screen.getByText("!")).toBeTruthy();
  });
});
