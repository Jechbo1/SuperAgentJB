"use strict";

const repositoryInput = document.querySelector("#repository-path");
const auditButton = document.querySelector("#select-repository");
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
  history.unshift({ ...report, auditedAt: new Date().toISOString() });
  localStorage.setItem(historyKey, JSON.stringify(history.slice(0, 10)));
  renderHistory(history.slice(0, 10));
}

function renderHistory(history) {
  setText("#history-count", `${history.length} saved audit${history.length === 1 ? "" : "s"}`);
  const historyBody = document.querySelector("#audit-history");
  if (!historyBody) return;
  if (!history.length) {
    historyBody.innerHTML = '<tr><td colspan="4">No saved audits.</td></tr>';
    return;
  }
  historyBody.innerHTML = history.map((item) => `
    <tr>
      <td>${escapeHtml(item.repository)}</td>
      <td>${escapeHtml((item.auditedAt || "").slice(0, 10) || "Unknown")}</td>
      <td>${escapeHtml(item.score)} / 100</td>
      <td><span class="badge ${item.score >= 80 ? "neutral" : "warning"}">${escapeHtml(item.score >= 80 ? "Review passed" : "Remediation required")}</span></td>
    </tr>
  `).join("");
}

function renderReport(report) {
  setText("#project-score", `${report.score} / 100`);
  setText("#project-score-status", report.score >= 80 ? "Ready for review" : "Needs remediation");
  setText("#evidence-count", String(report.evidence.length));
  setText("#finding-count", String(report.findings.length));
  setText("#verified-count", String(report.verifiedCount));
  setText("#audit-summary", `${report.repository} · ${report.description || "No repository description"} · default branch ${report.defaultBranch}`);
  setText("#report-area-count", `${report.findings.length} tracked areas`);

  const severityCounts = report.findings.reduce((counts, finding) => {
    counts[finding.severity] = (counts[finding.severity] || 0) + 1;
    return counts;
  }, {});
  setText("#finding-breakdown", `${severityCounts.HIGH || 0} high, ${severityCounts.MEDIUM || 0} medium, ${severityCounts.LOW || 0} low`);

  const securityAreas = ["Security", "Distribution"];
  const deliveryAreas = ["Documentation", "Project manifest", "Testing", "CI/CD"];
  const securityFindings = report.findings.filter((finding) => securityAreas.includes(finding.area));
  const deliveryFindings = report.findings.filter((finding) => deliveryAreas.includes(finding.area));
  setText("#security-auditor-count", `${securityFindings.length} finding${securityFindings.length === 1 ? "" : "s"}`);
  setText("#delivery-auditor-count", `${deliveryFindings.length} finding${deliveryFindings.length === 1 ? "" : "s"}`);
  setText("#security-auditor-status", securityFindings.length ? "Review required" : "Evidence detected");
  setText("#delivery-auditor-status", deliveryFindings.length ? "Review required" : "Evidence detected");
  setText("#security-auditor-title", securityFindings.length ? "Security evidence gaps" : "Security evidence detected");
  setText("#security-auditor-summary", securityFindings.length ? securityFindings.map((finding) => finding.area).join(", ") : "No minimum security or distribution gaps detected.");
  setText("#delivery-auditor-title", deliveryFindings.length ? "Delivery evidence gaps" : "Delivery evidence detected");
  setText("#delivery-auditor-summary", deliveryFindings.length ? deliveryFindings.map((finding) => finding.area).join(", ") : "README, manifest, tests and CI evidence were detected.");
  setText("#requirements-state-title", report.requirementsStatus === "NOT IMPLEMENTED" ? "Requirements evidence missing" : "Requirements evidence partial");
  setText("#requirements-state-summary", `${report.requirementsStatus} · ${report.evidence.includes("README") ? "README" : "No README"}; ${report.evidence.includes("Project manifest") ? "project manifest detected" : "no project manifest detected"}.`);

  const findingsBody = document.querySelector("#findings-table");
  findingsBody.innerHTML = report.findings.length
    ? report.findings.map((finding) => {
        const severityClass = finding.severity === "HIGH" ? "danger" : finding.severity === "MEDIUM" ? "warning" : "neutral";
        return `<tr><td>${escapeHtml(finding.area)}</td><td><span class="badge ${severityClass}">${escapeHtml(finding.severity)}</span></td><td>${escapeHtml(finding.status)}</td><td>${escapeHtml(finding.action)}</td></tr>`;
      }).join("")
    : '<tr><td colspan="4">No findings were generated.</td></tr>';

  const remediation = document.querySelector("#remediation-history");
  remediation.innerHTML = report.findings.map((finding, index) => `
    <article class="card">
      <h3>${index + 1} · ${escapeHtml(finding.area)}</h3>
      <p>${escapeHtml(finding.action)}</p>
    </article>
  `).join("") || '<article class="card"><h3>No remediation required</h3><p>The minimum repository signals were detected.</p></article>';
}

async function runAudit() {
  if (!window.SuperAgentAudit) {
    pathFeedback.textContent = "Audit engine failed to load.";
    return;
  }
  const input = repositoryInput.value.trim();
  auditButton.disabled = true;
  auditButton.textContent = "Scanning...";
  pathFeedback.textContent = "Fetching public repository metadata and file tree...";
  liveStatus.querySelector("strong").textContent = "Audit in progress";
  liveStatus.querySelector("span").textContent = "Reading public GitHub evidence only.";
  try {
    const report = await window.SuperAgentAudit.auditPublicRepository(input);
    renderReport(report);
    saveHistory(report);
    pathFeedback.textContent = `Audit complete for ${report.repository}.`;
    liveStatus.querySelector("strong").textContent = "Live repository data available";
    liveStatus.querySelector("span").textContent = "Evidence was retrieved from the public GitHub API.";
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
