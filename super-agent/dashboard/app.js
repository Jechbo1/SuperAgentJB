"use strict";

const repositoryInput = document.querySelector("#repository-path");
const auditButton = document.querySelector("#select-repository");
const dependencyAuditCheckbox = document.querySelector("#dependency-audit-opt-in");
const pathFeedback = document.querySelector("#path-feedback");
const liveStatus = document.querySelector("#live-status");
const historyKey = "super-agent-audit-history";

function setText(id, value) {
  const element = document.querySelector(id);
  if (element) element.textContent = value;
}

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = String(value);
  return element.innerHTML;
}

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(historyKey) || "[]");
  } catch (_) {
    return [];
  }
}

function saveHistory(report) {
  const history = getHistory().filter((item) => item.repository !== report.repository);
  history.unshift({
    repository: report.repository,
    auditedAt: new Date().toISOString(),
    signalCount: report.signalCount,
    totalChecks: report.totalChecks,
    commitSha: report.commitSha,
    findingCount: report.findings.length
  });
  localStorage.setItem(historyKey, JSON.stringify(history.slice(0, 10)));
  renderHistory(history.slice(0, 10));
}

function renderHistory(history) {
  setText("#history-count", `${history.length} saved audit${history.length === 1 ? "" : "s"}`);
  const historyBody = document.querySelector("#audit-history");
  if (!historyBody) return;
  if (!history.length) {
    historyBody.innerHTML = '<tr><td colspan="5">No saved audits.</td></tr>';
    return;
  }
  historyBody.innerHTML = history.map((item) => `
    <tr>
      <td>${escapeHtml(item.repository)}</td>
      <td>${escapeHtml((item.auditedAt || "").slice(0, 10) || "Unknown")}</td>
      <td>${escapeHtml(item.signalCount === undefined ? "—" : `${item.signalCount}/${item.totalChecks} · ${item.findingCount === undefined ? "—" : item.findingCount} confirmed`)}</td>
      <td>${escapeHtml(item.commitSha ? item.commitSha.slice(0, 7) : "—")}</td>
      <td>${item.signalCount === undefined ? "Legacy record · different metric" : "Paths, manifest, Actions, optional npm/OSV"}</td>
    </tr>
  `).join("");
}

function statusLabel(status) {
  const labels = {
    PATH_FOUND: "Path found",
    PATH_NOT_FOUND: "Path not found",
    PASS: "Passed",
    FAIL: "Finding",
    IN_PROGRESS: "In progress",
    UNKNOWN: "Unknown",
    NOT_ASSESSED: "Not assessed",
    NOT_APPLICABLE: "Not applicable",
    COMPLETE: "Scan complete"
  };
  return labels[status] || "Unknown";
}

function statusClass(status) {
  if (status === "FAIL") return "danger";
  if (status === "PASS" || status === "PATH_FOUND" || status === "COMPLETE") return "neutral";
  return "warning";
}

function evidenceMarkup(check, report) {
  let url = check.evidenceUrl;
  const repositoryPath = report.repository.split("/").map(encodeURIComponent).join("/");
  const ref = report.commitSha || report.defaultBranch;
  const encodedEvidencePath = check.evidencePath
    ? check.evidencePath.split("/").map(encodeURIComponent).join("/")
    : null;
  const sourceUrl = encodedEvidencePath
    ? `https://github.com/${repositoryPath}/blob/${encodeURIComponent(ref)}/${encodedEvidencePath}`
    : null;
  if (check.id.startsWith("osv-") && url) {
    try {
      const advisoryUrl = new URL(url);
      if (advisoryUrl.protocol === "https:" && advisoryUrl.hostname === "osv.dev") {
        const sourceLink = sourceUrl
          ? ` · <a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(check.evidencePath)}</a>`
          : "";
        return `<a href="${escapeHtml(advisoryUrl.href)}" target="_blank" rel="noopener noreferrer">OSV advisory</a>${sourceLink}`;
      }
    } catch (_) {
      return "Evidence link unavailable";
    }
  }
  if (!url && check.evidencePath) {
    url = sourceUrl;
  }
  if (url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "https:" && ["github.com", "osv.dev"].includes(parsed.hostname)) {
        const label = check.evidencePath || (check.id === "workflow-run" ? "Open workflow run" : check.id === "audited-commit" ? "Open audited commit" : "Open evidence");
        return `<a href="${escapeHtml(parsed.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
      }
    } catch (_) {
      return "Evidence link unavailable";
    }
  }
  return check.evidencePath ? escapeHtml(check.evidencePath) : "No direct link";
}

function renderReport(report) {
  setText("#coverage-value", `${report.signalCount} / ${report.totalChecks}`);
  setText("#evidence-count", String(report.evidence.length));
  setText("#finding-count", String(report.findings.length));
  const liveChecks = report.contentChecks.filter((check) => check.id !== "audited-commit");
  const passedCount = liveChecks.filter((check) => check.status === "PASS").length;
  const unknownCount = liveChecks.filter((check) => ["UNKNOWN", "IN_PROGRESS", "NOT_ASSESSED", "NOT_APPLICABLE"].includes(check.status)).length;
  setText("#content-review-status", `${passedCount} passed · ${report.findings.length} findings · ${unknownCount} unknown`);
  const commitSummary = report.commitSha ? ` · commit ${report.commitSha.slice(0, 7)}` : " · commit unknown";
  setText("#audit-summary", `${report.repository} · ${report.description || "No repository description"} · default branch ${report.defaultBranch}${commitSummary}`);
  setText("#report-area-count", `${report.checkCount} checks · paths, manifest and workflow evidence`);

  const securityChecks = report.checks.filter((check) => check.id === "security");
  const deliveryChecks = report.checks.filter((check) => ["documentation", "manifest", "tests", "ci", "package-json-valid", "npm-test-script", "workflow-run"].includes(check.id));
  const missingSecurity = securityChecks.filter((check) => check.status === "PATH_NOT_FOUND");
  const dependencyFindings = report.findings.filter((check) => check.id.startsWith("osv-"));
  const dependencyAudit = report.checks.find((check) => check.id === "npm-dependency-audit");
  const deliveryFailures = deliveryChecks.filter((check) => check.status === "FAIL");
  const deliveryUnknown = deliveryChecks.filter((check) => ["UNKNOWN", "IN_PROGRESS", "NOT_ASSESSED"].includes(check.status));
  const dependencyStatusLabels = {
    PASS: "No npm advisories",
    COMPLETE: "Advisories found",
    FAIL: "Lockfile invalid",
    UNKNOWN: "Check incomplete",
    NOT_ASSESSED: "Not assessed"
  };
  setText("#security-auditor-count", `${dependencyFindings.length} npm advisory finding${dependencyFindings.length === 1 ? "" : "s"}`);
  setText("#delivery-auditor-count", `${deliveryChecks.length} checks`);
  const securityStatus = document.querySelector("#security-auditor-status");
  if (securityStatus) {
    const dependencyStatusClass = dependencyAudit.status === "COMPLETE" ? "danger" : statusClass(dependencyAudit.status);
    securityStatus.className = `badge ${dependencyStatusClass}`;
    securityStatus.textContent = dependencyStatusLabels[dependencyAudit.status] || "Not assessed";
  }
  const deliveryStatus = document.querySelector("#delivery-auditor-status");
  if (deliveryStatus) {
    deliveryStatus.className = `badge ${deliveryFailures.length ? "danger" : deliveryUnknown.length ? "warning" : "neutral"}`;
    deliveryStatus.textContent = deliveryFailures.length ? `${deliveryFailures.length} finding(s)` : `${deliveryUnknown.length} unknown`;
  }
  setText("#security-auditor-title", "npm dependency advisories");
  setText("#security-auditor-summary", `${dependencyAudit.evidence} ${missingSecurity.length ? "No SECURITY.md or Dependabot configuration path was found." : "A security guidance or Dependabot path exists."} No source-code or secret scan was performed.`);
  setText("#delivery-auditor-title", "Documentation and delivery checks");
  setText("#delivery-auditor-summary", `${deliveryFailures.length} confirmed findings; ${deliveryUnknown.length} unknown or not assessed. Test commands are not run by this dashboard.`);
  setText("#requirements-state-title", "Requirements: not assessed");
  setText("#requirements-state-summary", "The audit checks file paths, parses a root package.json when present, and reads GitHub Actions results for the audited commit. It does not run tests, inspect general source code, or assess overall repository quality.");

  const findingsBody = document.querySelector("#findings-table");
  findingsBody.innerHTML = report.checks.map((check) => {
    const details = check.recommendation
      ? `${escapeHtml(check.evidence)}<br><strong>Suggestion:</strong> ${escapeHtml(check.recommendation)}`
      : escapeHtml(check.evidence);
    return `<tr><td>${escapeHtml(check.label)}</td><td><span class="badge ${statusClass(check.status)}">${statusLabel(check.status)}</span></td><td>${evidenceMarkup(check, report)}</td><td>${details}</td></tr>`;
  }).join("");

  const remediation = document.querySelector("#remediation-history");
  remediation.innerHTML = report.suggestions.map((suggestion, index) => `
    <article class="card">
      <h3>${index + 1} · ${escapeHtml(suggestion.label)}</h3>
      <p>${escapeHtml(suggestion.recommendation)}</p>
    </article>
  `).join("") || '<article class="card"><h3>No follow-up suggestion from these checks</h3><p>Unknown checks still need human review. This is not a complete repository audit or a production-readiness verdict.</p></article>';
}

async function runAudit() {
  if (!window.SuperAgentAudit) {
    pathFeedback.textContent = "Audit engine failed to load.";
    return;
  }
  const input = repositoryInput.value.trim();
  auditButton.disabled = true;
  auditButton.textContent = "Scanning...";
  const includeDependencyAudit = dependencyAuditCheckbox && dependencyAuditCheckbox.checked;
  pathFeedback.textContent = includeDependencyAudit
    ? "Fetching repository evidence and checking npm package versions against OSV..."
    : "Fetching public repository paths, a supported manifest and matching workflow results...";
  liveStatus.querySelector("strong").textContent = "Audit in progress";
  liveStatus.querySelector("span").textContent = "Reading public GitHub evidence only.";
  try {
    const report = await window.SuperAgentAudit.auditPublicRepository(input, { includeDependencyAudit });
    renderReport(report);
    saveHistory(report);
    pathFeedback.textContent = `Audit complete for ${report.repository}.`;
    liveStatus.querySelector("strong").textContent = "Live repository data available";
    liveStatus.querySelector("span").textContent = includeDependencyAudit
      ? "File paths, supported manifest content, Actions results and OSV dependency evidence are shown separately."
      : "File paths, supported manifest content and available Actions results are shown separately.";
  } catch (error) {
    pathFeedback.textContent = error.message;
    liveStatus.querySelector("strong").textContent = "Audit unavailable";
    liveStatus.querySelector("span").textContent = "Check the repository name or GitHub API availability.";
  } finally {
    auditButton.disabled = false;
    auditButton.textContent = "Run Audit";
  }
}

if (repositoryInput && auditButton && pathFeedback) {
  auditButton.addEventListener("click", runAudit);
  repositoryInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      runAudit();
    }
  });
  renderHistory(getHistory());
}
