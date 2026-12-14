const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../super-agent/dashboard/audit-engine.js");

test("parseGitHubRepository accepts owner/repo and GitHub URLs", () => {
  assert.deepEqual(engine.parseGitHubRepository("Jechbo1/SuperAgentJB"), {
    owner: "Jechbo1",
    repo: "SuperAgentJB"
  });
  assert.deepEqual(engine.parseGitHubRepository("https://github.com/Jechbo1/SuperAgentJB"), {
    owner: "Jechbo1",
    repo: "SuperAgentJB"
  });
  assert.equal(engine.parseGitHubRepository("not a repository"), null);
});

test("buildAuditReport produces evidence-based statuses", () => {
  const report = engine.buildAuditReport({
    owner: "example",
    repo: "demo",
    description: "Example repository",
    defaultBranch: "main",
    updatedAt: "2026-12-14",
    entries: [
      { path: "README.md", type: "blob" },
      { path: "package.json", type: "blob" },
      { path: "src/app.js", type: "blob" },
      { path: "tests/app.test.js", type: "blob" },
      { path: ".github/workflows/test.yml", type: "blob" },
      { path: "LICENSE", type: "blob" }
    ]
  });

  assert.equal(report.repository, "example/demo");
  assert.equal(report.requirementsStatus, "PARTIAL");
  assert.equal(report.testStatus, "IMPLEMENTED");
  assert.equal(report.ciStatus, "IMPLEMENTED");
  assert.ok(report.score >= 50);
  assert.ok(report.findings.length >= 1);
});

test("buildAuditReport identifies missing minimum evidence", () => {
  const report = engine.buildAuditReport({
    owner: "example",
    repo: "empty",
    description: null,
    defaultBranch: "main",
    updatedAt: null,
    entries: []
  });

  assert.equal(report.requirementsStatus, "NOT IMPLEMENTED");
  assert.equal(report.testStatus, "NOT IMPLEMENTED");
  assert.equal(report.ciStatus, "NOT IMPLEMENTED");
  assert.equal(report.documentationStatus, "NOT IMPLEMENTED");
  assert.ok(report.score < 50);
});
