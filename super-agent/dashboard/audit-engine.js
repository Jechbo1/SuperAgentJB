(function (root, factory) {
  const engine = factory();
  if (typeof module === "object" && module.exports) module.exports = engine;
  if (root) root.SuperAgentAudit = engine;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const MAX_PACKAGE_JSON_BYTES = 64 * 1024;
  const MAX_NPM_LOCKFILE_BYTES = 1000000;
  const MAX_NPM_PACKAGES = 500;
  const OSV_BATCH_SIZE = 100;
  const MAX_OSV_DETAILS = 100;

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

  function makeCheck(id, label, status, evidence, options) {
    const details = options || {};
    return {
      id,
      label,
      status,
      evidence,
      evidencePath: details.evidencePath || null,
      evidenceUrl: details.evidenceUrl || null,
      recommendation: details.recommendation || null
    };
  }

  function buildPackageJsonChecks(result) {
    const details = result || {};

    if (!details.path) {
      const reason = details.nestedPackageJson
        ? "Only a root package.json is checked in this phase; nested package manifests were not inspected."
        : "No root package.json was found; npm-specific checks are not assessed.";
      return [
        makeCheck("package-json-valid", "Root package.json syntax", "NOT_ASSESSED", reason),
        makeCheck("npm-test-script", "npm test script declared", "NOT_ASSESSED", reason)
      ];
    }
    return buildPackageJsonChecksFromContent(details);
  }

  function packageNameFromLockPath(path) {
    const parts = path.split("/");
    let packageName = null;
    for (let index = 0; index < parts.length - 1; index += 1) {
      if (parts[index] !== "node_modules") continue;
      if (parts[index + 1].startsWith("@") && parts[index + 2]) {
        packageName = `${parts[index + 1]}/${parts[index + 2]}`;
      } else {
        packageName = parts[index + 1];
      }
    }
    return packageName;
  }

  function parseNpmLockfile(content) {
    let lockfile;
    try {
      lockfile = JSON.parse(content);
    } catch (error) {
      return { status: "FAIL", reason: `Lockfile is not valid JSON: ${error.message}`, packages: [], unresolvedCount: 0 };
    }

    if (!lockfile || typeof lockfile !== "object" || Array.isArray(lockfile)) {
      return { status: "FAIL", reason: "Lockfile root must be a JSON object.", packages: [], unresolvedCount: 0 };
    }
    const version = Number(lockfile.lockfileVersion || 0);
    if (![1, 2, 3].includes(version)) {
      return { status: "UNKNOWN", reason: `Unsupported npm lockfileVersion ${version || "missing"}; only versions 1, 2, and 3 are inspected.`, packages: [], unresolvedCount: 0 };
    }

    const packages = new Map();
    let unresolvedCount = 0;
    const addPackage = (name, entry) => {
      if (!entry || typeof entry !== "object") {
        unresolvedCount += 1;
        return;
      }
      if (entry.link) {
        unresolvedCount += 1;
        return;
      }
      const packageName = typeof entry.name === "string" && entry.name ? entry.name : name;
      const packageVersion = typeof entry.version === "string" ? entry.version : "";
      if (!packageName || packageName.length > 214 || !/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/.test(packageName)
        || packageVersion.length > 128
        || !/^v?(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(packageVersion)) {
        unresolvedCount += 1;
        return;
      }
      const key = `${packageName}\u0000${packageVersion}`;
      const existing = packages.get(key);
      if (existing) existing.occurrences += 1;
      else packages.set(key, { name: packageName, version: packageVersion, occurrences: 1 });
    };

    if (lockfile.packages && typeof lockfile.packages === "object" && !Array.isArray(lockfile.packages)) {
      for (const [path, entry] of Object.entries(lockfile.packages)) {
        if (!path || !path.startsWith("node_modules/")) continue;
        addPackage(packageNameFromLockPath(path), entry);
      }
    } else if (lockfile.dependencies && typeof lockfile.dependencies === "object" && !Array.isArray(lockfile.dependencies)) {
      const pendingDependencies = [lockfile.dependencies];
      while (pendingDependencies.length) {
        const dependencies = pendingDependencies.pop();
        for (const [name, entry] of Object.entries(dependencies)) {
          addPackage(name, entry);
          if (entry && entry.dependencies && typeof entry.dependencies === "object" && !Array.isArray(entry.dependencies)) {
            pendingDependencies.push(entry.dependencies);
          }
        }
      }
    } else {
      return { status: "UNKNOWN", reason: "Lockfile contains neither a supported packages nor dependencies tree.", packages: [], unresolvedCount: 0 };
    }

    return {
      status: "PASS",
      reason: null,
      packages: Array.from(packages.values()),
      unresolvedCount
    };
  }

  function extractOsvSeverity(vulnerability) {
    if (Array.isArray(vulnerability.severity) && vulnerability.severity.length) {
      const severity = vulnerability.severity.find((item) => item && typeof item === "object" && item.score)
        || vulnerability.severity.find((item) => item && typeof item === "object");
      if (!severity) return null;
      return severity.score ? `${severity.type || "Severity"} ${severity.score}` : severity.type || null;
    }
    const databaseSeverity = vulnerability.database_specific && typeof vulnerability.database_specific === "object"
      ? vulnerability.database_specific.severity
      : null;
    return typeof databaseSeverity === "string" && databaseSeverity ? databaseSeverity : null;
  }

  function extractOsvFixedVersions(vulnerability, packageName) {
    const versions = new Set();
    for (const affected of Array.isArray(vulnerability.affected) ? vulnerability.affected : []) {
      if (!affected || !affected.package || affected.package.name !== packageName || affected.package.ecosystem !== "npm") continue;
      for (const range of Array.isArray(affected.ranges) ? affected.ranges : []) {
        if (!range) continue;
        for (const event of Array.isArray(range.events) ? range.events : []) {
          if (event && typeof event.fixed === "string") versions.add(event.fixed);
        }
      }
    }
    return Array.from(versions);
  }

  function buildNpmDependencyAudit(options) {
    const details = options || {};
    const lockfilePath = details.lockfilePath || null;
    const evidenceUrl = details.evidenceUrl || null;
    const makeSummary = (status, evidence, recommendation) => ({
      check: makeCheck("npm-dependency-audit", "npm lockfile vulnerability check", status, evidence, {
        evidencePath: lockfilePath,
        evidenceUrl,
        recommendation
      }),
      findings: []
    });

    if (!details.optedIn) {
      return makeSummary("NOT_ASSESSED", "Optional OSV dependency check was not selected; no package metadata was sent to OSV.");
    }
    if (!lockfilePath) {
      return makeSummary("NOT_ASSESSED", "No root npm-shrinkwrap.json or package-lock.json was found; npm dependency advisories were not checked.");
    }
    if (details.error) {
      return makeSummary("UNKNOWN", `Could not complete the npm dependency check: ${details.error}`, "Retry after the public GitHub and OSV APIs are available.");
    }
    if (details.oversized) {
      return makeSummary("UNKNOWN", `${lockfilePath} exceeds the ${MAX_NPM_LOCKFILE_BYTES}-byte inspection limit and was not downloaded; no package metadata was sent to OSV.`, "Use a local dependency scanner for this larger lockfile.");
    }

    const parsed = details.parsed;
    if (!parsed || parsed.status !== "PASS") {
      const status = parsed && parsed.status === "FAIL" ? "FAIL" : "UNKNOWN";
      const recommendation = status === "FAIL" ? "Regenerate or repair the npm lockfile before relying on dependency results." : "Use a supported npm lockfile with exact resolved package versions.";
      const reason = parsed ? parsed.reason : "The npm lockfile could not be inspected.";
      return makeSummary(status, `${reason} No package metadata was sent to OSV.`, recommendation);
    }
    if (parsed.packages.length > MAX_NPM_PACKAGES) {
      return makeSummary("UNKNOWN", `The lockfile contains ${parsed.packages.length} distinct resolved package versions; the per-audit limit is ${MAX_NPM_PACKAGES}. No package metadata was sent to OSV.`, "Use a local dependency scanner for this larger lockfile.");
    }
    if (!parsed.packages.length) {
      return makeSummary("NOT_ASSESSED", "No resolved npm package versions were available to query; no package metadata was sent to OSV.");
    }

    const vulnerabilityDetails = details.vulnerabilityDetails || Object.create(null);
    const findings = [];
    const seenFindings = new Set();
    let missingDetails = false;
    for (const match of details.matches || []) {
      if (!match || !match.package || !Array.isArray(match.vulns)) continue;
      for (const vulnerability of match.vulns) {
        if (!vulnerability || typeof vulnerability.id !== "string" || !vulnerability.id) continue;
        const findingKey = `${vulnerability.id}\u0000${match.package.name}\u0000${match.package.version}`;
        if (seenFindings.has(findingKey)) continue;
        seenFindings.add(findingKey);
        const advisory = Object.prototype.hasOwnProperty.call(vulnerabilityDetails, vulnerability.id)
          ? vulnerabilityDetails[vulnerability.id]
          : null;
        if (!advisory) missingDetails = true;
        const severity = advisory ? extractOsvSeverity(advisory) : null;
        const fixedVersions = advisory ? extractOsvFixedVersions(advisory, match.package.name) : [];
        const advisorySummary = advisory && typeof advisory.summary === "string" ? advisory.summary.trim() : "";
        const evidenceParts = [`${vulnerability.id} matches resolved package ${match.package.name}@${match.package.version}.`];
        if (severity) evidenceParts.push(`OSV severity: ${severity}.`);
        if (advisorySummary) evidenceParts.push(advisorySummary);
        if (!advisory) evidenceParts.push("Full advisory details were unavailable; use the OSV link.");
        const recommendation = fixedVersions.length
          ? `Review the advisory and update ${match.package.name} to a fixed version such as ${fixedVersions.join(", ")}.`
          : `Review the OSV advisory for affected ranges and available remediation for ${match.package.name}.`;
        findings.push(makeCheck(
          `osv-${encodeURIComponent(vulnerability.id)}-${encodeURIComponent(match.package.name)}-${encodeURIComponent(match.package.version)}`,
          `${vulnerability.id} · ${match.package.name}@${match.package.version}`,
          "FAIL",
          evidenceParts.join(" "),
          {
            evidencePath: lockfilePath,
            evidenceUrl: `https://osv.dev/vulnerability/${encodeURIComponent(vulnerability.id)}`,
            recommendation
          }
        ));
      }
    }

    const unresolved = [];
    if (parsed.unresolvedCount) unresolved.push(`${parsed.unresolvedCount} lockfile entries had links or unsupported version formats`);
    if (details.queryError) unresolved.push(`OSV query failed: ${details.queryError}`);
    if (details.paginated) unresolved.push("OSV returned paginated results that were not fully loaded");
    if (details.detailError || missingDetails) {
      unresolved.push(`some advisory details could not be retrieved${details.detailErrorMessage ? `: ${details.detailErrorMessage}` : ""}`);
    }
    if (details.detailLimitReached) unresolved.push(`advisory detail lookup was capped at ${MAX_OSV_DETAILS} unique IDs`);
    const status = unresolved.length ? "UNKNOWN" : findings.length ? "COMPLETE" : "PASS";
    const queriedCount = Number.isFinite(details.queriedCount) ? details.queriedCount : parsed.packages.length;
    const evidence = `Queried ${queriedCount} of ${parsed.packages.length} distinct npm package versions with OSV. ${findings.length} advisory match(es) found.${unresolved.length ? ` Incomplete evidence: ${unresolved.join("; ")}.` : ""}`;
    const recommendation = findings.length
      ? "Review each linked advisory and its fixed-version guidance; this scan does not update dependencies."
      : unresolved.length
        ? "Review the incomplete-evidence details before relying on this scan."
        : null;

    return {
      check: makeCheck("npm-dependency-audit", "npm lockfile vulnerability check", status, evidence, {
        evidencePath: lockfilePath,
        evidenceUrl,
        recommendation
      }),
      findings
    };
  }

  function buildPackageJsonChecksFromContent(result) {
    const details = result || {};
    const path = details.path || null;
    const evidenceUrl = details.evidenceUrl || null;
    const unknown = (reason, recommendation) => [
      makeCheck("package-json-valid", "Root package.json syntax", "UNKNOWN", reason, { evidencePath: path, evidenceUrl }),
      makeCheck("npm-test-script", "npm test script declared", "UNKNOWN", reason, {
        evidencePath: path,
        evidenceUrl,
        recommendation
      })
    ];

    if (details.error) {
      return unknown(`Could not read ${path}: ${details.error}`, "Retry after GitHub API access is available.");
    }

    if (details.size > MAX_PACKAGE_JSON_BYTES) {
      return unknown(`${path} is larger than the ${MAX_PACKAGE_JSON_BYTES}-byte inspection limit and was not downloaded.`, "Review the manifest using an appropriate local tool.");
    }

    if (typeof details.content !== "string") {
      return unknown(`The content of ${path} was not available for inspection.`, "Retry the audit when the GitHub API is available.");
    }

    let manifest;
    try {
      manifest = JSON.parse(details.content);
    } catch (error) {
      return [
        makeCheck("package-json-valid", "Root package.json syntax", "FAIL", `GitHub returned ${path}, but its contents are not valid JSON: ${error.message}`, {
          evidencePath: path,
          evidenceUrl,
          recommendation: "Correct the JSON syntax in package.json."
        }),
        makeCheck("npm-test-script", "npm test script declared", "NOT_ASSESSED", "The manifest could not be parsed, so its scripts could not be inspected.", { evidencePath: path, evidenceUrl })
      ];
    }

    const scripts = manifest && typeof manifest.scripts === "object" && manifest.scripts !== null
      ? manifest.scripts
      : {};
    const testScript = typeof scripts.test === "string" ? scripts.test.trim() : "";
    return [
      makeCheck("package-json-valid", "Root package.json syntax", "PASS", `${path} contains valid JSON. Dependency compatibility and build behavior were not checked.`, { evidencePath: path, evidenceUrl }),
      testScript
        ? makeCheck("npm-test-script", "npm test script declared", "PASS", `${path} declares scripts.test. The command was not run.`, { evidencePath: path, evidenceUrl })
        : makeCheck("npm-test-script", "npm test script declared", "UNKNOWN", `${path} has no non-empty scripts.test entry. This does not prove that the project has no tests or that tests fail.`, {
            evidencePath: path,
            evidenceUrl,
            recommendation: "If npm test is the intended test command, declare it in package.json; otherwise use the project's actual test runner."
          })
    ];
  }

  function buildWorkflowRunCheck(options) {
    const details = options || {};
    if (!details.workflowFound) {
      return makeCheck("workflow-run", "GitHub Actions result for audited commit", "NOT_ASSESSED", "No GitHub Actions workflow path was detected; no run status was queried.");
    }
    if (!details.commitSha) {
      return makeCheck("workflow-run", "GitHub Actions result for audited commit", "UNKNOWN", "The current commit SHA could not be resolved, so workflow runs could not be matched to the audited revision.");
    }
    if (details.error) {
      return makeCheck("workflow-run", "GitHub Actions result for audited commit", "UNKNOWN", `GitHub Actions run status could not be retrieved: ${details.error}`);
    }

    const response = details.response || {};
    const runs = Array.isArray(response.workflow_runs) ? response.workflow_runs : [];
    if (runs.length === 0) {
      return makeCheck("workflow-run", "GitHub Actions result for audited commit", "UNKNOWN", `No workflow run was returned for audited commit ${details.commitSha.slice(0, 7)}.`);
    }

    const latestRuns = new Map();
    for (const run of runs) {
      const key = run.workflow_id || run.name || run.id;
      if (!latestRuns.has(key)) latestRuns.set(key, run);
    }
    const selectedRuns = Array.from(latestRuns.values());
    const failedRuns = selectedRuns.filter((run) =>
      run.status === "completed" && ["failure", "timed_out", "action_required", "startup_failure"].includes(run.conclusion)
    );
    const activeRuns = selectedRuns.filter((run) => ["queued", "requested", "waiting", "in_progress"].includes(run.status));
    const runForLink = failedRuns[0] || activeRuns[0] || selectedRuns[0];
    const evidenceUrl = Number.isFinite(Number(runForLink.id))
      ? `https://github.com/${details.owner}/${details.repo}/actions/runs/${Number(runForLink.id)}`
      : null;
    const runSummary = selectedRuns.map((run) => `${run.name || "Workflow"}: ${run.status || "unknown"}${run.conclusion ? ` (${run.conclusion})` : ""}`).join("; ");

    if (failedRuns.length > 0) {
      return makeCheck("workflow-run", "GitHub Actions result for audited commit", "FAIL", `At least one latest workflow run failed for commit ${details.commitSha.slice(0, 7)}. ${runSummary}`, {
        evidenceUrl,
        recommendation: "Open the linked workflow run and inspect the failed job before deciding on a fix."
      });
    }
    if (activeRuns.length > 0) {
      return makeCheck("workflow-run", "GitHub Actions result for audited commit", "IN_PROGRESS", `Workflow runs are not all complete for commit ${details.commitSha.slice(0, 7)}. ${runSummary}`, { evidenceUrl });
    }
    if (selectedRuns.every((run) => run.status === "completed" && run.conclusion === "success")) {
      if (Number(response.total_count) > runs.length) {
        return makeCheck("workflow-run", "GitHub Actions result for audited commit", "UNKNOWN", `Only the first ${runs.length} of ${response.total_count} workflow runs were inspected; success cannot be confirmed for all runs. ${runSummary}`, { evidenceUrl });
      }
      return makeCheck("workflow-run", "GitHub Actions result for audited commit", "PASS", `All returned latest workflow runs succeeded for audited commit ${details.commitSha.slice(0, 7)}. ${runSummary}`, { evidenceUrl });
    }
    return makeCheck("workflow-run", "GitHub Actions result for audited commit", "UNKNOWN", `The workflow results do not establish success or failure for commit ${details.commitSha.slice(0, 7)}. ${runSummary}`, { evidenceUrl });
  }

  function buildAuditReport(repository) {
    const entries = Array.isArray(repository.entries) ? repository.entries : [];
    const paths = entries.map((entry) => String(entry.path || "").replace(/\\/g, "/"));
    const lowerPaths = paths.map((path) => path.toLowerCase());
    const findPath = (pattern) => {
      const index = lowerPaths.findIndex((path) => pattern.test(path));
      return index < 0 ? null : paths[index];
    };

    const definitions = [
      {
        id: "documentation",
        label: "README file",
        pattern: /(^|\/)readme(?:\.md|\.txt)?$/,
        meaning: "A matching README path exists; its content and accuracy were not reviewed.",
        recommendation: "If this repository needs onboarding documentation, add or update a README with setup and verification steps."
      },
      {
        id: "manifest",
        label: "Project manifest",
        pattern: /(^|\/)(package\.json|pyproject\.toml|requirements[^/]*\.txt|[^/]+\.sln|[^/]+\.csproj|gemfile|go\.mod|cargo\.toml)$/,
        meaning: "A supported project manifest path exists; dependencies and build configuration were not reviewed.",
        recommendation: "If the project has a build or runtime, add its dependency manifest or build descriptor."
      },
      {
        id: "tests",
        label: "Test files or folders",
        pattern: /(^|\/)(__tests__|test|tests|spec)(\/|$)|(^|\/)(test|spec)[-_][^/]+\.(?:[cm]?[jt]sx?|py|cs|java|go|rs|rb|php)$|(\.|-)(test|spec)\.(?:[cm]?[jt]sx?|py|cs|java|go|rs|rb|php)$/,
        meaning: "A path resembling a test file or folder exists; tests were not run.",
        recommendation: "Add focused automated tests if this project has behavior that needs verification."
      },
      {
        id: "ci",
        label: "GitHub Actions workflow",
        pattern: /(^|\/)\.github\/workflows\/[^/]+\.(ya?ml)$/,
        meaning: "A workflow file path exists; workflow validity and recent run results were not checked.",
        recommendation: "Add CI checks if changes should be validated automatically."
      },
      {
        id: "license",
        label: "License file",
        pattern: /(^|\/)licen(c|s)e(?:\.[^/]+)?$/,
        meaning: "A matching license path exists; the license terms were not reviewed.",
        recommendation: "Add an explicit license if you intend to grant others reuse rights."
      },
      {
        id: "security",
        label: "Security guidance or Dependabot config",
        pattern: /(^|\/)(security\.md|dependabot\.ya?ml)$/,
        meaning: "A security guidance or Dependabot configuration path exists; no security scan was performed.",
        recommendation: "Consider adding private vulnerability-reporting guidance or dependency update configuration."
      },
      {
        id: "gitignore",
        label: "Git ignore file",
        pattern: /(^|\/)\.gitignore$/,
        meaning: "A .gitignore path exists; its rules were not reviewed.",
        recommendation: "Review ignore rules to avoid committing generated files or local secrets."
      }
    ];

    const pathChecks = definitions.map((definition) => {
      const evidencePath = findPath(definition.pattern);
      return makeCheck(
        definition.id,
        definition.label,
        evidencePath ? "PATH_FOUND" : "PATH_NOT_FOUND",
        evidencePath
          ? `Found path: ${evidencePath}. ${definition.meaning}`
          : `No matching path in the public repository file tree. ${definition.meaning}`,
        { evidencePath, recommendation: definition.recommendation }
      );
    });
    const packagePath = lowerPaths.includes("package.json")
      ? paths[lowerPaths.indexOf("package.json")]
      : null;
    const nestedPackageJson = !packagePath && lowerPaths.some((path) => path.endsWith("/package.json"));
    const packageJsonChecks = repository.packageJsonChecks || buildPackageJsonChecks({ path: packagePath, nestedPackageJson });
    const workflowRunCheck = repository.workflowRunCheck || buildWorkflowRunCheck({
      workflowFound: pathChecks.some((check) => check.id === "ci" && check.status === "PATH_FOUND"),
      commitSha: repository.commitSha
    });
    const dependencyAudit = repository.dependencyAudit || buildNpmDependencyAudit({ optedIn: false });
    const commitCheck = repository.commitSha
      ? makeCheck("audited-commit", "Audited default-branch commit", "PASS", `Default branch ${repository.defaultBranch || "unknown"} resolved to commit ${repository.commitSha}.`, {
          evidenceUrl: `https://github.com/${repository.owner}/${repository.repo}/commit/${repository.commitSha}`
        })
      : makeCheck("audited-commit", "Audited default-branch commit", "UNKNOWN", "The commit SHA could not be resolved; runtime checks cannot be tied to a specific revision.");
    const contentChecks = [commitCheck, ...packageJsonChecks, workflowRunCheck, dependencyAudit.check, ...dependencyAudit.findings];
    const checks = [...pathChecks, ...contentChecks];
    const findings = contentChecks.filter((check) => check.status === "FAIL");
    const suggestions = [
      ...pathChecks.filter((check) => check.status === "PATH_NOT_FOUND"),
      ...contentChecks.filter((check) => check.recommendation && !check.id.startsWith("osv-"))
    ];
    const evidence = pathChecks.filter((check) => check.evidencePath).map((check) => check.evidencePath);
    const signalCount = evidence.length;
    const liveChecks = contentChecks.filter((check) => check.id !== "audited-commit");
    const passedCount = liveChecks.filter((check) => check.status === "PASS").length;
    const findingCount = liveChecks.filter((check) => check.status === "FAIL").length;
    const unresolvedCount = liveChecks.filter((check) => ["UNKNOWN", "IN_PROGRESS", "NOT_ASSESSED", "NOT_APPLICABLE"].includes(check.status)).length;

    return {
      repository: repository.owner + "/" + repository.repo,
      defaultBranch: repository.defaultBranch || "unknown",
      commitSha: repository.commitSha || null,
      updatedAt: repository.updatedAt || null,
      description: repository.description || null,
      signalCount,
      totalChecks: pathChecks.length,
      checkCount: checks.length,
      contentReviewStatus: `${passedCount} passed · ${findingCount} findings · ${unresolvedCount} unknown or not assessed`,
      evidence,
      findings,
      suggestions,
      pathChecks,
      contentChecks,
      checks,
      requirementsStatus: "NOT_ASSESSED",
      testStatus: pathChecks.find((check) => check.id === "tests").status,
      ciStatus: pathChecks.find((check) => check.id === "ci").status,
      documentationStatus: pathChecks.find((check) => check.id === "documentation").status
    };
  }

  async function optionalJson(url) {
    try {
      return { data: await fetchJson(url), error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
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

  function decodeBase64Utf8(content) {
    const binary = atob(content.replace(/\s/g, ""));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function githubBlobUrl(target, ref, path) {
    const repositoryPath = `${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}`;
    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    return `https://github.com/${repositoryPath}/blob/${encodeURIComponent(ref)}/${encodedPath}`;
  }

  async function fetchGitHubTextFile(apiBase, entry, commitSha, maxBytes, target) {
    const evidenceUrl = commitSha ? githubBlobUrl(target, commitSha, entry.path) : null;
    const size = Number(entry.size);
    if (Number.isFinite(size) && size > maxBytes) return { path: entry.path, evidenceUrl, size };
    if (!commitSha) {
      return { path: entry.path, evidenceUrl, size, error: "the audited commit SHA is unavailable" };
    }
    const encodedPath = entry.path.split("/").map(encodeURIComponent).join("/");
    const result = await optionalJson(`${apiBase}/contents/${encodedPath}?ref=${encodeURIComponent(commitSha)}`);
    if (result.error) return { path: entry.path, evidenceUrl, size, error: result.error };
    const file = result.data;
    if (!file || typeof file !== "object") {
      return { path: entry.path, evidenceUrl, size, error: "GitHub returned an invalid file response" };
    }
    const fileSize = Number(file.size);
    if (Number.isFinite(fileSize) && fileSize > maxBytes) return { path: entry.path, evidenceUrl, size: fileSize };
    if (file.encoding !== "base64" || typeof file.content !== "string") {
      return { path: entry.path, evidenceUrl, size: fileSize, error: "GitHub did not return base64 file content" };
    }
    try {
      return { path: entry.path, evidenceUrl, size: fileSize, content: decodeBase64Utf8(file.content), error: null };
    } catch (error) {
      return { path: entry.path, evidenceUrl, size: fileSize, error: `could not decode the file content: ${error.message}` };
    }
  }

  async function fetchPackageJsonChecks(apiBase, entries, commitSha, target) {
    const rootPackage = entries.find((entry) => String(entry.path || "").toLowerCase() === "package.json" && entry.type === "blob");
    if (!rootPackage) {
      return buildPackageJsonChecks({
        path: null,
        nestedPackageJson: entries.some((entry) => String(entry.path || "").toLowerCase().endsWith("/package.json"))
      });
    }
    const file = await fetchGitHubTextFile(apiBase, rootPackage, commitSha, MAX_PACKAGE_JSON_BYTES, target);
    return buildPackageJsonChecks(file);
  }

  async function fetchOsvJson(url, body) {
    const response = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    if (!response.ok) throw new Error(`OSV API error (${response.status}).`);
    return response.json();
  }

  async function queryOsvPackages(packages) {
    const matches = [];
    let queryError = null;
    let paginated = false;
    let queriedCount = 0;
    for (let index = 0; index < packages.length; index += OSV_BATCH_SIZE) {
      const batch = packages.slice(index, index + OSV_BATCH_SIZE);
      let response;
      try {
        response = await fetchOsvJson("https://api.osv.dev/v1/querybatch", {
          queries: batch.map((item) => ({
            package: { name: item.name, ecosystem: "npm" },
            version: item.version
          }))
        });
      } catch (error) {
        queryError = error.message;
        break;
      }
      if (!Array.isArray(response.results) || response.results.length !== batch.length) {
        queryError = "OSV returned a result count that did not match the query batch.";
        break;
      }
      if (response.results.some((result) => !result || typeof result !== "object" || Array.isArray(result))) {
        queryError = "OSV returned an invalid result in the query batch.";
        break;
      }
      response.results.forEach((result, resultIndex) => {
        if (result && result.next_page_token) paginated = true;
        matches.push({
          package: batch[resultIndex],
          vulns: result && Array.isArray(result.vulns)
            ? result.vulns.filter((vulnerability) => vulnerability && typeof vulnerability.id === "string" && vulnerability.id)
            : []
        });
      });
      queriedCount += batch.length;
    }

    const vulnerabilityIds = Array.from(new Set(matches.flatMap((match) =>
      match.vulns.map((vulnerability) => vulnerability && vulnerability.id).filter((id) => typeof id === "string" && id)
    )));
    const idsToFetch = vulnerabilityIds.slice(0, MAX_OSV_DETAILS);
    const vulnerabilityDetails = Object.create(null);
    let detailError = false;
    let detailErrorMessage = null;
    for (let index = 0; index < idsToFetch.length; index += 10) {
      const batch = idsToFetch.slice(index, index + 10);
      const results = await Promise.all(batch.map(async (id) => {
        try {
          return { id, data: await fetchOsvJson(`https://api.osv.dev/v1/vulns/${encodeURIComponent(id)}`) };
        } catch (error) {
          return { id, data: null, error: error.message };
        }
      }));
      for (const result of results) {
        if (result.data) vulnerabilityDetails[result.id] = result.data;
        else {
          detailError = true;
          detailErrorMessage = detailErrorMessage || result.error;
        }
      }
    }
    return {
      matches,
      vulnerabilityDetails,
      queriedCount,
      queryError,
      paginated,
      detailError,
      detailErrorMessage,
      detailLimitReached: vulnerabilityIds.length > MAX_OSV_DETAILS
    };
  }

  async function scanNpmDependencies(apiBase, entries, commitSha, target, optedIn) {
    if (!optedIn) return buildNpmDependencyAudit({ optedIn: false });
    const lockfiles = entries.filter((entry) =>
      entry.type === "blob" && ["package-lock.json", "npm-shrinkwrap.json"].includes(String(entry.path || "").toLowerCase())
    );
    const lockfile = lockfiles.find((entry) => String(entry.path).toLowerCase() === "npm-shrinkwrap.json")
      || lockfiles.find((entry) => String(entry.path).toLowerCase() === "package-lock.json");
    if (!lockfile) return buildNpmDependencyAudit({ optedIn: true });

    const file = await fetchGitHubTextFile(apiBase, lockfile, commitSha, MAX_NPM_LOCKFILE_BYTES, target);
    if (Number.isFinite(file.size) && file.size > MAX_NPM_LOCKFILE_BYTES) {
      return buildNpmDependencyAudit({
        optedIn: true,
        lockfilePath: file.path,
        evidenceUrl: file.evidenceUrl,
        oversized: true
      });
    }
    if (file.error) {
      return buildNpmDependencyAudit({
        optedIn: true,
        lockfilePath: file.path,
        evidenceUrl: file.evidenceUrl,
        error: file.error
      });
    }
    const parsed = parseNpmLockfile(file.content);
    if (parsed.status !== "PASS" || parsed.packages.length > MAX_NPM_PACKAGES || !parsed.packages.length) {
      return buildNpmDependencyAudit({
        optedIn: true,
        lockfilePath: file.path,
        evidenceUrl: file.evidenceUrl,
        parsed
      });
    }
    const osvResults = await queryOsvPackages(parsed.packages);
    return buildNpmDependencyAudit({
      optedIn: true,
      lockfilePath: file.path,
      evidenceUrl: file.evidenceUrl,
      parsed,
      ...osvResults
    });
  }

  async function auditPublicRepository(input, options) {
    const target = parseGitHubRepository(input);
    if (!target) throw new Error("Enter a valid GitHub URL or owner/repository.");
    const configuration = options || {};
    const apiBase = `https://api.github.com/repos/${target.owner}/${target.repo}`;
    const metadata = await fetchJson(apiBase);
    if (metadata.private) throw new Error("Private repositories are not supported.");
    const commitResult = await optionalJson(`${apiBase}/commits/${encodeURIComponent(metadata.default_branch)}`);
    const commitSha = commitResult.data && commitResult.data.sha;
    const treeReference = commitSha || metadata.default_branch;
    const tree = await fetchJson(`${apiBase}/git/trees/${encodeURIComponent(treeReference)}?recursive=1`);
    if (tree.truncated) throw new Error("Repository tree is too large for this client-side audit.");
    const entries = tree.tree || [];
    const workflowFound = entries.some((entry) => /(^|\/)\.github\/workflows\/[^/]+\.(ya?ml)$/i.test(String(entry.path || "")));
    let workflowRunCheck;
    if (!workflowFound) {
      workflowRunCheck = buildWorkflowRunCheck({ workflowFound: false });
    } else if (commitResult.error) {
      workflowRunCheck = buildWorkflowRunCheck({ workflowFound: true, error: commitResult.error });
    } else if (!commitSha) {
      workflowRunCheck = buildWorkflowRunCheck({ workflowFound: true, commitSha: null });
    } else {
      const runsResult = await optionalJson(`${apiBase}/actions/runs?head_sha=${encodeURIComponent(commitSha)}&per_page=100`);
      workflowRunCheck = buildWorkflowRunCheck({
        workflowFound: true,
        commitSha,
        owner: target.owner,
        repo: target.repo,
        response: runsResult.data,
        error: runsResult.error
      });
    }
    const packageJsonChecks = await fetchPackageJsonChecks(apiBase, entries, commitSha, target);
    const dependencyAudit = await scanNpmDependencies(
      apiBase,
      entries,
      commitSha,
      target,
      configuration.includeDependencyAudit === true
    );
    return buildAuditReport({
      ...target,
      description: metadata.description,
      defaultBranch: metadata.default_branch,
      updatedAt: metadata.updated_at,
      commitSha,
      entries,
      packageJsonChecks,
      workflowRunCheck,
      dependencyAudit
    });
  }

  return {
    parseGitHubRepository,
    parseNpmLockfile,
    buildAuditReport,
    buildPackageJsonChecks,
    buildWorkflowRunCheck,
    buildNpmDependencyAudit,
    auditPublicRepository
  };
});
