# Azure Debug Plan

> This plan is the source of truth for generating the
> VS Code debug setup in this workspace.
>
> **Status:** Implemented
> **Execution Mode:** Guided
> **Created:** 2026-12-14T22:49:01+02:00
> **Last Updated:** 2026-12-14T22:53:00+02:00
>
> <!-- Guided Mode - requires review and approval before generating. -->

---

## Prerequisites

| Tool / Extension | Category | Service(s) | Installed | Version |
|------------------|----------|------------|-----------|---------|
| Git | Runtime / SCM | * | ✅ | 2.56.1 |
| Chrome | Browser | frontend-dashboard | ✅ | 158.0.8127.108 |

> ⚠️ **Action required:** Chrome was positively detected. No Node.js, container runtime, or VS Code Azure/Python extensions are required for this static project.

---

## Debug Configurations

Each checked row below produces a VS Code debug configuration in `.vscode/launch.json`.

| Generate | Debug Config Name | Service Label | Service Root | Project Type | Runtime | Version | Azure Dependencies |
|----------|--------------------|---------------|--------------|--------------|---------|---------|-----|
| [x] | Audit Dashboard (debug) | frontend-dashboard | ./super-agent/dashboard | frontend-static | vanilla-js/browser | — | — |

<details>
<summary>ℹ️ Project Type Descriptions</summary>

| Project Type | Description |
|-------------|-------------|
| frontend-static | Browser-served static HTML, CSS, and JavaScript with no build step or framework |

</details>

**Recommended launch:** Launch `file://${workspaceFolder}/super-agent/dashboard/index.html` in Chrome using the built-in `chrome` debugger. Set `webRoot` to `./super-agent/dashboard`, with no pre-launch task because the project has no build or dev-server dependency. Direct local-file debugging is the selected approach; do not add an optional HTTP server.

**Recommended task:** No task is required. Do not add an HTTP server, package script, or container task unless the static files are later moved behind a framework/dev server.

---

## Orchestrator

No Azure emulator containers or local service orchestrator are needed.

| Orchestrator | Container Runtime | Compose Command | Description |
|-------------|-------------------|-----------------|-------------|
| — | — | — | Static-only project; no emulator orchestration |

---

## Emulators

No Azure dependencies or emulator mappings were detected.

---

## Architecture Diagram

The static dashboard runs entirely in the browser and uses no backend, network API, datastore, or Azure service.

```mermaid
graph LR
    UI["Audit Dashboard<br/>Static HTML / CSS / JavaScript"] -->|"No network calls"| DATA["Illustrative in-page sample data"]
```

---

## Migrations

No database dependency or migration strategy is present.

---

## API Test Collections

No testable HTTP endpoints or Azure Function triggers are implemented. The repository path control is a local JavaScript-only demo; it does not call an API or read the filesystem.

---

## Convenience Scripts

No convenience scripts are needed. The project README explicitly defines local use as opening `index.html` directly; there is no package manager or build step.

## Debug Configuration Checklist

✅ Audit Dashboard (debug) — `launch.json` parsed; configured local-file target and dashboard JS/CSS assets exist. HTTP verification skipped: direct local-file launch uses no server.

> ✅ Final teardown — no validation processes were started; no ports or emulators were opened.
> ⚠️ VS Code F5 launch and browser breakpoint attachment require interactive VS Code and were not verifiable from this terminal.
> ⚠️ Limited support — no dedicated `frontend-static` or `vanilla-js/browser` generation reference was present; generated only the explicitly requested best-effort Chrome launcher.

