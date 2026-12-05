import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluate, isAccepted, toMarkdown } from "./zap-alerts.mjs";

const report = (...alerts) => ({ site: [{ alerts }] });
const alert = (pluginid, name, riskcode, ...uris) => ({ pluginid, alert: name, riskcode: String(riskcode), instances: uris.map((uri) => ({ uri })) });
const CSP = { pluginId: "10055", alert: "^CSP: script-src unsafe-inline$", uri: "^http://[^/]+:3000/", reason: "RR-1" };

describe("isAccepted", () => {
  const flattened = (uris) => ({ pluginId: "10055", name: "CSP: script-src unsafe-inline", risk: 2, uris });

  it("needs the plugin, the name and every URL to match", () => {
    assert.equal(isAccepted(flattened(["http://h:3000/en", "http://h:3000/es"]), CSP), true);
    assert.equal(isAccepted(flattened(["http://h:3000/en", "http://h:8000/admin"]), CSP), false);
    assert.equal(isAccepted({ ...flattened(["http://h:3000/en"]), name: "CSP: style-src unsafe-inline" }, CSP), false);
    assert.equal(isAccepted({ ...flattened(["http://h:3000/en"]), pluginId: "10038" }, CSP), false);
  });

  it("never accepts an alert without instances", () => {
    assert.equal(isAccepted(flattened([]), CSP), false);
  });
});

describe("evaluate", () => {
  const reports = {
    site: report(
      alert("10055", "CSP: script-src unsafe-inline", 2, "http://h:3000/en"),
      alert("40012", "Cross Site Scripting (Reflected)", 3, "http://h:3000/en?q=x"),
      alert("90004", "Cross-Origin-Embedder-Policy Header Missing or Invalid", 1, "http://h:3000/en"),
    ),
  };

  it("blocks medium and high alerts that are not accepted", () => {
    const { blocking, accepted, others } = evaluate(reports, [CSP]);
    assert.deepEqual(blocking.map((a) => a.pluginId), ["40012"]);
    assert.deepEqual(accepted.map((a) => a.pluginId), ["10055"]);
    assert.deepEqual(others.map((a) => a.pluginId), ["90004"]);
  });

  it("reports what is accepted and what is not", () => {
    const text = toMarkdown(evaluate(reports, [CSP]));
    assert.match(text, /1 alert\(s\) of medium or high risk/);
    assert.match(text, /High \| Cross Site Scripting \(Reflected\) \(40012\) \| site/);
    assert.match(text, /Accepted \(1\)/);
  });

  it("is calm when nothing blocks", () => {
    assert.match(toMarkdown(evaluate({ site: report() }, [])), /No new alert of medium or high risk/);
  });
});
