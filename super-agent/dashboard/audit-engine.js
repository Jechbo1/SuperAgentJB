(function (root, factory) {
  const engine = factory();
  if (typeof module === "object" && module.exports) module.exports = engine;
  if (root) root.SuperAgentAudit = engine;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function parseGitHubRepository(input) {
    const value = String(input || "").trim();
    if (!value) return null;
    let path = value;
    try {
      if (/^https?:\/\//i.test(value)) {
        const url = new URL(value);
        if (url.hostname.toLowerCase() !== "github.com") return null;
        path = url.pathname;
      }
    } catch (_) {
      return null;
    }
    path = path.replace(/^\/|\/$/g, "").replace(/\.git$/, "");
    const parts = path.split("/").filter(Boolean);
    if (parts.length < 2) return null;
    if (!/^[A-Za-z0-9_.-]+$/.test(parts[0]) || !/^[A-Za-z0-9_.-]+$/.test(parts[1])) return null;
    return { owner: parts[0], repo: parts[1] };
  }

  function buildAuditReport(repository) {
    const entries = Array.isArray(repository.entries) ? repository.entries : [];
    const paths = entries.map((entry) => String(entry.path || "").replace(/\\/g, "/"));
    const lowerPaths = paths.map((path) => path.toLowerCase());
    const has = (pattern) => lowerPaths.some((path) => pattern.test(path));

    const readme = has(/(^|\/)readme(?:\.md|\.txt)?$/);
    const manifest = has(/(^|\/)(package\.json|pyproject\.toml|requirements[^/]*\.txt|[^/]+\.sln|[^/]+\.csproj|gemfile|go\.mod|cargo\.toml)$/);
    const tests = has(/(^|\/)(__tests__|test|tests|spec)(\/|$)|(\.|-)(test|spec)\.[^/]+$/);
    const ci = has(/(^|\/)\.github\/workflows\/[^/]+\.(ya?ml)$/);
    const license = has(/(^|\/)licen(c|s)e(?:\.[^/]+)?$/);
    const securityPolicy = has(/(^|\/)(security\.md|dependabot\.ya?ml)$/);
    const gitignore = has(/(^|\/)\.gitignore$/);

    const documentationStatus = readme ? "VERIFIED" : "NOT IMPLEMENTED";
    const testStatus = tests ? "IMPLEMENTED" : "NOT IMPLEMENTED";
    const ciStatus = ci ? "IMPLEMENTED" : "NOT IMPLEMENTED";
    const requirementsStatus = readme && manifest ? "PARTIAL" : (readme || manifest ? "UNKNOWN" : "NOT IMPLEMENTED");

    const categories = [
      ["Documentation", readme ? 80 : 10],
      ["Implementation", manifest ? 70 : 25],
      ["Testing", tests ? 65 : 10],
      ["Integration", ci ? 70 : 20],
      ["Security", securityPolicy ? 75 : (gitignore ? 45 : 25)],
      ["Release readiness", license && manifest && readme ? 75 : 35]
    ];
    const score = Math.round(categories.reduce((sum, item) => sum + item[1], 0) / categories.length);

    const findings = [];
    if (!readme) findings.push({ severity: "HIGH", area: "Documentation", status: "Open", action: "Add a README describing purpose, setup and verification." });
    if (!manifest) findings.push({ severity: "HIGH", area: "Project manifest", status: "Open", action: "Add a dependency manifest or build descriptor." });
    if (!tests) findings.push({ severity: "HIGH", area: "Testing", status: "Open", action: "Add focused automated tests for critical behavior." });
    if (!ci) findings.push({ severity: "MEDIUM", area: "CI/CD", status: "Open", action: "Add a workflow that installs dependencies, tests and validates the change." });
    if (!securityPolicy) findings.push({ severity: "MEDIUM", area: "Security", status: "Open", action: "Add SECURITY.md or dependency update automation." });
    if (!license) findings.push({ severity: "LOW", area: "Distribution", status: "Open", action: "Add an explicit license if the repository will be shared." });

    const evidence = [
      readme ? "README" : null,
      manifest ? "Project manifest" : null,
      tests ? "Test files" : null,
      ci ? "CI workflow" : null,
      license ? "License" : null,
      securityPolicy ? "Security policy" : null,
      gitignore ? "Git ignore" : null
    ].filter(Boolean);

    return {
      repository: repository.owner + "/" + repository.repo,
      defaultBranch: repository.defaultBranch || "unknown",
      updatedAt: repository.updatedAt || null,
      description: repository.description || null,
      score,
      evidence,
      findings,
      categories,
      requirementsStatus,
      testStatus,
      ciStatus,
      documentationStatus,
      verifiedCount: evidence.length
    };
  }

  async function fetchJson(url) {
    const response = await fetch(url, {
      headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(response.status === 404 ? "Repository not found or not public." : `GitHub API error (${response.status}). ${body.slice(0, 120)}`);
    }
    return response.json();
  }

  async function auditPublicRepository(input) {
    const target = parseGitHubRepository(input);
    if (!target) throw new Error("Enter a valid GitHub URL or owner/repository.");
    const apiBase = `https://api.github.com/repos/${target.owner}/${target.repo}`;
    const metadata = await fetchJson(apiBase);
    if (metadata.private) throw new Error("Private repositories are not supported.");
    const tree = await fetchJson(`${apiBase}/git/trees/${encodeURIComponent(metadata.default_branch)}?recursive=1`);
    if (tree.truncated) throw new Error("Repository tree is too large for this client-side audit.");
    return buildAuditReport({
      ...target,
      description: metadata.description,
      defaultBranch: metadata.default_branch,
      updatedAt: metadata.updated_at,
      entries: tree.tree || []
    });
  }

  return { parseGitHubRepository, buildAuditReport, auditPublicRepository };
});
