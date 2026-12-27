import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addUp, budgetsFrom, heavier, kindOf, overBudget, toMarkdown } from "./page-weight.mjs";

const KB = 1024;

describe("kindOf", () => {
  it("maps Playwright's resource types to budget kinds", () => {
    assert.equal(kindOf("script"), "js");
    assert.equal(kindOf("stylesheet"), "css");
    assert.equal(kindOf("font"), "font");
    assert.equal(kindOf("image"), "image");
    assert.equal(kindOf("document"), "document");
    assert.equal(kindOf("fetch"), "other");
  });
});

describe("addUp", () => {
  it("adds bytes by kind, the total and the requests", () => {
    const weight = addUp([
      { resourceType: "script", bytes: 10 },
      { resourceType: "script", bytes: 5 },
      { resourceType: "stylesheet", bytes: 3 },
      { resourceType: "fetch", bytes: 2 },
    ]);
    assert.equal(weight.js, 15);
    assert.equal(weight.css, 3);
    assert.equal(weight.other, 2);
    assert.equal(weight.total, 20);
    assert.equal(weight.requests, 4);
  });
});

describe("heavier", () => {
  it("keeps the larger value of each field", () => {
    assert.deepEqual(heavier({ js: 5, requests: 9 }, { js: 7, requests: 3 }), { js: 7, requests: 9 });
    assert.deepEqual(heavier(undefined, { js: 1 }), { js: 1 });
  });
});

describe("overBudget", () => {
  const budgets = { "/a": { js: 100 * KB, css: 10 * KB, total: 200 * KB, requests: 20 } };

  it("passes a page within its budget", () => {
    assert.deepEqual(overBudget({ "/a": { js: 100 * KB, css: KB, total: 150 * KB, requests: 20 } }, budgets), []);
  });

  it("names each limit a page goes over", () => {
    const problems = overBudget({ "/a": { js: 101 * KB, css: KB, total: 150 * KB, requests: 21 } }, budgets);
    assert.deepEqual(problems, ["/a: js 101.0 KB over the budget of 100.0 KB", "/a: requests 21 over the budget of 20"]);
  });

  it("fails a page with no budget", () => {
    assert.match(overBudget({ "/b": { js: 1, css: 1, total: 1, requests: 1 } }, budgets)[0], /^\/b: no budget/);
  });
});

describe("budgetsFrom", () => {
  it("leaves 15% of room, bytes rounded up to the KB", () => {
    assert.deepEqual(budgetsFrom({ "/a": { js: 100 * KB, css: 10 * KB, total: 1000, requests: 10, font: 5 } }), {
      "/a": { js: 115 * KB, css: 12 * KB, total: 2 * KB, requests: 12 },
    });
  });
});

describe("toMarkdown", () => {
  it("shows each weight against its budget", () => {
    const table = toMarkdown({ "/a": { js: 50 * KB, css: KB, total: 60 * KB, requests: 5 } }, { "/a": { js: 100 * KB, css: 2 * KB, total: 80 * KB, requests: 9 } });
    assert.match(table, /\| `\/a` \| 50\.0 KB \/ 100\.0 KB \| 1\.0 KB \/ 2\.0 KB \| 60\.0 KB \/ 80\.0 KB \| 5 \/ 9 \|/);
  });
});
