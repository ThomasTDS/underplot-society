import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluate, findingsOf, isAccepted, isExpired, toMarkdown } from "./trivy-findings.mjs";

const vuln = (VulnerabilityID, PkgName, FixedVersion) => ({ VulnerabilityID, PkgName, InstalledVersion: "1.0", FixedVersion, Severity: "HIGH" });
const report = (...results) => ({ Results: results });

const postgres = report(
  { Target: "postgres:18 (alpine 3.24.4)", Vulnerabilities: [vuln("CVE-1", "libxml2", "2.0"), vuln("CVE-2", "krb5-libs", "")] },
  { Target: "usr/local/bin/gosu", Vulnerabilities: [vuln("CVE-3", "stdlib", "1.25")] },
);
const backend = report(
  { Target: "app:local (alpine 3.24.4)", Vulnerabilities: [vuln("CVE-4", "openssl", "3.5.10")] },
  { Target: "/app/.env", Secrets: [{ RuleID: "aws-access-key-id", StartLine: 3, Severity: "CRITICAL" }] },
);
const config = report({
  Target: "backend/Dockerfile",
  Misconfigurations: [
    { ID: "DS-0002", Title: "Image user should not be root", Severity: "HIGH", Status: "FAIL" },
    { ID: "DS-0026", Title: "No HEALTHCHECK", Severity: "LOW", Status: "PASS" },
  ],
});

const OS = { scan: "^postgres:", target: "\\(alpine ", id: "^CVE-", until: "2027-01-04", reason: "waiting for the image" };
const GOSU = { scan: "^postgres:", target: "^usr/local/bin/gosu$", id: ".", reason: "never runs" };

describe("findingsOf", () => {
  it("flattens vulnerabilities, secrets and failed checks, with their scan", () => {
    const found = [...findingsOf(backend, "app"), ...findingsOf(config, "config")];
    assert.deepEqual(
      found.map((f) => [f.kind, f.id, f.scan]),
      [["vulnerability", "CVE-4", "app"], ["secret", "aws-access-key-id", "app"], ["misconfiguration", "DS-0002", "config"]],
    );
  });

  it("copes with a report without results", () => {
    assert.deepEqual(findingsOf({}, "x"), []);
  });
});

describe("isAccepted", () => {
  const finding = { scan: "postgres:18", target: "usr/local/bin/gosu", id: "CVE-3", package: "stdlib" };

  it("needs the scan and the id, and the target and package when the entry gives them", () => {
    assert.equal(isAccepted(finding, GOSU), true);
    assert.equal(isAccepted({ ...finding, scan: "app:local" }, GOSU), false);
    assert.equal(isAccepted({ ...finding, target: "usr/bin/other" }, GOSU), false);
    assert.equal(isAccepted(finding, { ...GOSU, package: "^openssl$" }), false);
  });
});

describe("isExpired", () => {
  it("applies an entry through its last day, and one without a date always", () => {
    assert.equal(isExpired(OS, "2027-01-04"), false);
    assert.equal(isExpired(OS, "2027-01-05"), true);
    assert.equal(isExpired(GOSU, "2099-01-01"), false);
  });
});

describe("evaluate", () => {
  const reports = { "postgres:18": postgres, "app:local": backend, config };

  it("blocks fixable vulnerabilities, secrets and failed checks that are not accepted", () => {
    const { blocking, accepted, unfixed, expired } = evaluate(reports, [OS, GOSU], "2026-12-05");
    assert.deepEqual(blocking.map((f) => f.id), ["CVE-4", "aws-access-key-id", "DS-0002"]);
    assert.deepEqual(accepted.map((f) => f.id), ["CVE-1", "CVE-3"]);
    assert.deepEqual(unfixed.map((f) => f.id), ["CVE-2"]);
    assert.deepEqual(expired, []);
  });

  it("blocks again once an entry is past its date", () => {
    const { blocking, expired } = evaluate(reports, [OS, GOSU], "2027-02-01");
    assert.ok(blocking.some((f) => f.id === "CVE-1"));
    assert.deepEqual(expired, [OS]);
  });

  it("reports what blocks, what is accepted and what has no fix", () => {
    const markdown = toMarkdown(evaluate(reports, [OS, GOSU], "2027-02-01"));
    assert.match(markdown, /4 finding\(s\) to fix/);
    assert.match(markdown, /past their date/);
    assert.match(markdown, /No fixed version yet \(1\)/);
    assert.match(toMarkdown(evaluate({}, [], "2026-12-05")), /No new finding to fix\./);
  });
});
