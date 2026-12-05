import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { analyse, quarantineProblems, toMarkdown } from "./flakiness.mjs";

const ISSUE = "https://github.com/ThomasTDS/underplot-society/issues/12";
const annotations = (issue, until) => [
  ...(issue ? [{ type: "issue", description: issue }] : []),
  ...(until ? [{ type: "until", description: until }] : []),
];

/** A report shaped as Playwright's JSON reporter writes it. */
const report = (...specs) => ({
  suites: [{ title: "ui/a.spec.ts", specs: [], suites: [{ title: "group", specs, suites: [] }] }],
});
const spec = (title, status, tags = [], notes = []) => ({
  title,
  file: "ui/a.spec.ts",
  line: 3,
  tags,
  tests: [{ projectName: "chromium", status, annotations: notes }],
});

describe("analyse", () => {
  it("lists tests that passed only on a retry, with where they are", () => {
    const { flaky } = analyse({ regression: report(spec("steady", "expected"), spec("shaky", "flaky")) }, "2026-12-05");
    assert.deepEqual(
      flaky.map((t) => [t.title, t.location, t.run]),
      [["group › shaky", "ui/a.spec.ts:3", "regression"]],
    );
  });

  it("keeps quarantined tests apart, with their problems", () => {
    const { flaky, quarantined } = analyse(
      { quarantine: report(spec("set aside", "flaky", ["quarantine"], annotations(ISSUE, "2026-12-20"))) },
      "2026-12-05",
    );
    assert.equal(flaky.length, 0);
    assert.deepEqual(quarantined.map((t) => [t.title, t.problems]), [["group › set aside", []]]);
  });
});

describe("quarantine rules", () => {
  const problems = (notes) => quarantineProblems({ annotations: notes }, "2026-12-05");

  it("accept an issue URL and a deadline within 30 days", () => {
    assert.deepEqual(problems(annotations(ISSUE, "2026-12-05")), []);
    assert.deepEqual(problems(annotations(ISSUE, "2027-01-04")), []);
  });

  it("require the issue's URL", () => {
    assert.match(problems(annotations(null, "2026-12-20")).join(), /issue/);
    assert.match(problems(annotations("#12", "2026-12-20")).join(), /issue/);
  });

  it("require a real date", () => {
    assert.match(problems(annotations(ISSUE, null)).join(), /date/);
    assert.match(problems(annotations(ISSUE, "soon")).join(), /date/);
  });

  it("fail a deadline that passed, or one too far away", () => {
    assert.match(problems(annotations(ISSUE, "2026-12-04")).join(), /passed on 2026-12-04/);
    assert.match(problems(annotations(ISSUE, "2027-01-05")).join(), /more than 30 days/);
  });
});

describe("toMarkdown", () => {
  it("says so when all is calm", () => {
    const text = toMarkdown({ flaky: [], quarantined: [] });
    assert.match(text, /No test needed a retry/);
    assert.match(text, /No test in quarantine/);
  });

  it("shows a quarantined test's issue, deadline and last outcome", () => {
    const text = toMarkdown(
      analyse({ quarantine: report(spec("set aside", "unexpected", ["quarantine"], annotations(ISSUE, "2026-12-20"))) }, "2026-12-05"),
    );
    assert.match(text, new RegExp(`set aside.*${ISSUE}.*2026-12-20.*failed`));
  });
});
