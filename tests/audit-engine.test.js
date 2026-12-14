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

test("buildAuditReport reports path signals without claiming content was verified", () => {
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
      { path: "LICENSE", type: "blob" },
      { path: ".gitignore", type: "blob" }
    ]
  });

  assert.equal(report.repository, "example/demo");
  assert.equal(report.signalCount, 6);
  assert.equal(report.totalChecks, 7);
  assert.equal(report.checkCount, 12);
  assert.match(report.contentReviewStatus, /unknown or not assessed/);
  assert.equal(report.requirementsStatus, "NOT_ASSESSED");
  assert.equal(report.testStatus, "PATH_FOUND");
  assert.equal(report.ciStatus, "PATH_FOUND");
  assert.deepEqual(report.checks.find((check) => check.id === "tests").evidencePath, "tests/app.test.js");
  assert.equal(report.findings.length, 0);
  assert.ok(report.suggestions.some((check) => check.id === "security"));
  assert.match(report.checks.find((check) => check.id === "ci").evidence, /not checked/);
});

test("buildAuditReport shows missing paths as suggestions, not severity-rated defects", () => {
  const report = engine.buildAuditReport({
    owner: "example",
    repo: "empty",
    description: null,
    defaultBranch: "main",
    updatedAt: null,
    entries: []
  });

  assert.equal(report.signalCount, 0);
  assert.equal(report.totalChecks, 7);
  assert.equal(report.requirementsStatus, "NOT_ASSESSED");
  assert.equal(report.testStatus, "PATH_NOT_FOUND");
  assert.equal(report.ciStatus, "PATH_NOT_FOUND");
  assert.equal(report.documentationStatus, "PATH_NOT_FOUND");
  assert.equal(report.findings.length, 0);
  assert.equal(report.suggestions.length, 7);
  assert.ok(report.suggestions.every((suggestion) => suggestion.recommendation));
});

test("buildAuditReport does not mistake test-related documentation for executable tests", () => {
  const report = engine.buildAuditReport({
    owner: "example",
    repo: "docs-only",
    entries: [
      { path: "README.md", type: "blob" },
      { path: "docs/smoke-test.md", type: "blob" },
      { path: ".github/agents/references/test-plan.md", type: "blob" }
    ]
  });

  assert.equal(report.checks.find((check) => check.id === "tests").status, "PATH_NOT_FOUND");
});

test("package manifest checks distinguish invalid JSON from an unverified test script", () => {
  const valid = engine.buildPackageJsonChecks({
    path: "package.json",
    content: JSON.stringify({ scripts: { test: "node --test" } })
  });
  assert.equal(valid[0].status, "PASS");
  assert.equal(valid[1].status, "PASS");
  assert.match(valid[1].evidence, /was not run/);

  const invalid = engine.buildPackageJsonChecks({ path: "package.json", content: "{\"scripts\":" });
  assert.equal(invalid[0].status, "FAIL");
  assert.equal(invalid[1].status, "NOT_ASSESSED");

  const noTestScript = engine.buildPackageJsonChecks({
    path: "package.json",
    content: JSON.stringify({ scripts: { build: "vite build" } })
  });
  assert.equal(noTestScript[0].status, "PASS");
  assert.equal(noTestScript[1].status, "UNKNOWN");

  const oversized = engine.buildPackageJsonChecks({
    path: "package.json",
    size: 64 * 1024 + 1
  });
  assert.equal(oversized[0].status, "UNKNOWN");
  assert.match(oversized[0].evidence, /inspection limit/);
});

test("npm lockfile parser handles package-lock v1-v3 and reports unresolved entries", () => {
  const modern = engine.parseNpmLockfile(JSON.stringify({
    lockfileVersion: 3,
    packages: {
      "": {},
      "node_modules/lodash": { version: "4.17.20" },
      "node_modules/@scope/tool": { version: "1.2.3" },
      "node_modules/lodash/node_modules/other": { version: "2.0.0" },
      "node_modules/local-link": { link: true }
    }
  }));
  assert.equal(modern.status, "PASS");
  assert.deepEqual(modern.packages.map((item) => item.name), ["lodash", "@scope/tool", "other"]);
  assert.equal(modern.unresolvedCount, 1);

  const legacy = engine.parseNpmLockfile(JSON.stringify({
    lockfileVersion: 1,
    dependencies: { lodash: { version: "4.17.20", dependencies: { other: { version: "2.0.0" } } } }
  }));
  assert.deepEqual(legacy.packages.map((item) => item.name), ["lodash", "other"]);
  assert.equal(engine.parseNpmLockfile("{").status, "FAIL");
  assert.equal(engine.parseNpmLockfile(JSON.stringify({ lockfileVersion: 4, packages: {} })).status, "UNKNOWN");
  assert.equal(engine.parseNpmLockfile(JSON.stringify({
    lockfileVersion: 3,
    packages: { "node_modules/not a package": { version: "1.0.0" } }
  })).unresolvedCount, 1);
});

test("OSV dependency results surface advisory, severity, fixes, and incomplete states", () => {
  const parsed = engine.parseNpmLockfile(JSON.stringify({
    lockfileVersion: 3,
    packages: { "node_modules/lodash": { version: "4.17.20" } }
  }));
  const result = engine.buildNpmDependencyAudit({
    optedIn: true,
    lockfilePath: "package-lock.json",
    evidenceUrl: "https://github.com/example/demo/blob/abc/package-lock.json",
    parsed,
    matches: [{
      package: { name: "lodash", version: "4.17.20" },
      vulns: [{ id: "GHSA-test-1234" }]
    }],
    vulnerabilityDetails: {
      "GHSA-test-1234": {
        summary: "Example advisory",
        severity: [{ type: "CVSS_V3", score: "7.5" }],
        affected: [{
          package: { ecosystem: "npm", name: "lodash" },
          ranges: [{ events: [{ introduced: "0" }, { fixed: "4.17.21" }] }]
        }]
      }
    }
  });
  assert.equal(result.check.status, "COMPLETE");
  assert.equal(result.findings.length, 1);
  assert.match(result.findings[0].evidence, /CVSS_V3 7.5/);
  assert.match(result.findings[0].recommendation, /4\.17\.21/);
  assert.equal(result.findings[0].evidenceUrl, "https://osv.dev/vulnerability/GHSA-test-1234");

  const unaffected = engine.buildNpmDependencyAudit({
    optedIn: true,
    lockfilePath: "package-lock.json",
    parsed,
    matches: [{ package: { name: "lodash", version: "4.17.20" }, vulns: [] }],
    vulnerabilityDetails: {}
  });
  assert.equal(unaffected.check.status, "PASS");
  assert.equal(unaffected.findings.length, 0);

  const incomplete = engine.buildNpmDependencyAudit({
    optedIn: true,
    lockfilePath: "package-lock.json",
    parsed,
    matches: [],
    queriedCount: 0,
    queryError: "OSV unavailable"
  });
  assert.equal(incomplete.check.status, "UNKNOWN");
  assert.match(incomplete.check.evidence, /Queried 0 of 1/);

  const capped = engine.buildNpmDependencyAudit({
    optedIn: true,
    lockfilePath: "package-lock.json",
    parsed: { status: "PASS", packages: Array(501).fill({ name: "pkg", version: "1.0.0" }), unresolvedCount: 0 }
  });
  assert.equal(capped.check.status, "UNKNOWN");
  assert.match(capped.check.evidence, /No package metadata was sent/);

  const oversized = engine.buildNpmDependencyAudit({
    optedIn: true,
    lockfilePath: "package-lock.json",
    oversized: true
  });
  assert.equal(oversized.check.status, "UNKNOWN");
  assert.match(oversized.check.evidence, /was not downloaded/);
  assert.equal(engine.buildNpmDependencyAudit({ optedIn: false }).check.status, "NOT_ASSESSED");
});

test("workflow check is tied to the audited commit and preserves unknown states", () => {
  const successful = engine.buildWorkflowRunCheck({
    workflowFound: true,
    commitSha: "abc123456789",
    owner: "example",
    repo: "demo",
    response: {
      total_count: 1,
      workflow_runs: [{ id: 42, workflow_id: 7, name: "CI", status: "completed", conclusion: "success" }]
    }
  });
  assert.equal(successful.status, "PASS");
  assert.match(successful.evidence, /abc1234/);
  assert.equal(successful.evidenceUrl, "https://github.com/example/demo/actions/runs/42");

  const failed = engine.buildWorkflowRunCheck({
    workflowFound: true,
    commitSha: "abc123456789",
    owner: "example",
    repo: "demo",
    response: {
      total_count: 1,
      workflow_runs: [{ id: 43, name: "CI", status: "completed", conclusion: "failure" }]
    }
  });
  assert.equal(failed.status, "FAIL");
  assert.ok(failed.recommendation);

  const inProgress = engine.buildWorkflowRunCheck({
    workflowFound: true,
    commitSha: "abc123456789",
    response: {
      total_count: 1,
      workflow_runs: [{ id: 44, name: "CI", status: "in_progress", conclusion: null }]
    }
  });
  assert.equal(inProgress.status, "IN_PROGRESS");

  const noRun = engine.buildWorkflowRunCheck({
    workflowFound: true,
    commitSha: "abc123456789",
    response: { total_count: 0, workflow_runs: [] }
  });
  assert.equal(noRun.status, "UNKNOWN");
});

test("live audit pins tree, manifest, and Actions lookups to one resolved commit", async () => {
  const commitSha = "abc123456789abcdef";
  const requestedUrls = [];
  const originalFetch = global.fetch;
  const packageContent = Buffer.from(JSON.stringify({ scripts: { test: "node --test" } })).toString("base64");
  global.fetch = async (url) => {
    requestedUrls.push(String(url));
    let data;
    if (url === "https://api.github.com/repos/example/demo") {
      data = { private: false, default_branch: "main", description: "Demo", updated_at: "2026-01-01" };
    } else if (url === "https://api.github.com/repos/example/demo/commits/main") {
      data = { sha: commitSha };
    } else if (url === `https://api.github.com/repos/example/demo/git/trees/${commitSha}?recursive=1`) {
      data = { tree: [
        { path: "README.md", type: "blob" },
        { path: "package.json", type: "blob", size: Buffer.byteLength(Buffer.from(packageContent, "base64")) },
        { path: "package-lock.json", type: "blob", size: 100 },
        { path: ".github/workflows/ci.yml", type: "blob" }
      ] };
    } else if (url === `https://api.github.com/repos/example/demo/actions/runs?head_sha=${commitSha}&per_page=100`) {
      data = { total_count: 1, workflow_runs: [{ id: 8, workflow_id: 3, name: "CI", status: "completed", conclusion: "success" }] };
    } else if (url === `https://api.github.com/repos/example/demo/contents/package.json?ref=${commitSha}`) {
      data = { size: Buffer.byteLength(Buffer.from(packageContent, "base64")), encoding: "base64", content: packageContent };
    } else {
      throw new Error(`Unexpected request: ${url}`);
    }
    return { ok: true, json: async () => data };
  };

  try {
    const report = await engine.auditPublicRepository("example/demo");
    assert.equal(report.commitSha, commitSha);
    assert.ok(requestedUrls.some((url) => url.includes(`/git/trees/${commitSha}?`)));
    assert.ok(requestedUrls.some((url) => url.includes(`/actions/runs?head_sha=${commitSha}`)));
    assert.ok(requestedUrls.some((url) => url.includes(`/contents/package.json?ref=${commitSha}`)));
    assert.equal(
      report.checks.find((check) => check.id === "package-json-valid").evidenceUrl,
      `https://github.com/example/demo/blob/${commitSha}/package.json`
    );
    assert.equal(report.checks.find((check) => check.id === "workflow-run").status, "PASS");
    assert.equal(report.checks.find((check) => check.id === "npm-dependency-audit").status, "NOT_ASSESSED");
    assert.ok(!requestedUrls.some((url) => url.includes("package-lock.json") || url.includes("api.osv.dev")));
  } finally {
    global.fetch = originalFetch;
  }
});

test("opted-in npm audit sends only package coordinates to OSV", async () => {
  const commitSha = "def4567890abcdef";
  const requestedUrls = [];
  const originalFetch = global.fetch;
  const lockContent = JSON.stringify({
    lockfileVersion: 3,
    packages: { "": {}, "node_modules/lodash": { version: "4.17.20" } }
  });
  const encodedLock = Buffer.from(lockContent).toString("base64");
  let queryBody;
  global.fetch = async (url, options) => {
    requestedUrls.push(String(url));
    let data;
    if (url === "https://api.github.com/repos/example/demo") {
      data = { private: false, default_branch: "main", description: "Demo" };
    } else if (url === "https://api.github.com/repos/example/demo/commits/main") {
      data = { sha: commitSha };
    } else if (url === `https://api.github.com/repos/example/demo/git/trees/${commitSha}?recursive=1`) {
      data = { tree: [{ path: "package-lock.json", type: "blob", size: Buffer.byteLength(lockContent) }] };
    } else if (url === `https://api.github.com/repos/example/demo/contents/package-lock.json?ref=${commitSha}`) {
      data = { size: Buffer.byteLength(lockContent), encoding: "base64", content: encodedLock };
    } else if (url === "https://api.osv.dev/v1/querybatch") {
      queryBody = JSON.parse(options.body);
      data = { results: [{ vulns: [{ id: "GHSA-test-1234" }] }] };
    } else if (url === "https://api.osv.dev/v1/vulns/GHSA-test-1234") {
      data = {
        id: "GHSA-test-1234",
        summary: "Example advisory",
        affected: [{
          package: { ecosystem: "npm", name: "lodash" },
          ranges: [{ events: [{ introduced: "0" }, { fixed: "4.17.21" }] }]
        }]
      };
    } else {
      throw new Error(`Unexpected request: ${url}`);
    }
    return { ok: true, json: async () => data };
  };

  try {
    const report = await engine.auditPublicRepository("example/demo", { includeDependencyAudit: true });
    assert.deepEqual(queryBody, {
      queries: [{ package: { name: "lodash", ecosystem: "npm" }, version: "4.17.20" }]
    });
    assert.equal(report.checks.find((check) => check.id === "npm-dependency-audit").status, "COMPLETE");
    assert.equal(report.findings.length, 1);
    assert.equal(report.findings[0].evidencePath, "package-lock.json");
    assert.ok(!JSON.stringify(queryBody).includes("example/demo"));
    assert.ok(requestedUrls.some((url) => url === "https://api.osv.dev/v1/querybatch"));
  } finally {
    global.fetch = originalFetch;
  }
});
