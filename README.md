# Super Agent JB

**Super Agent JB** is an evidence-based repository audit dashboard for public GitHub repositories.

It reads repository metadata and file structure through the public GitHub API, summarizes minimum evidence for documentation, implementation, testing, CI/CD and security, and stores recent audit results in browser local storage. The project also includes the Master Orchestrator rules, auditor roles, reusable skills and report templates for repository-intelligence workflows.

The live static dashboard is available at: https://jechbo1.github.io/SuperAgentJB/

## Run the dashboard

Open `super-agent/dashboard/index.html` directly, or serve the repository from a static HTTP server:

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080/super-agent/dashboard/`.

Enter an `owner/repository` name or public GitHub URL and select **Run Audit**. The dashboard uses the public GitHub API and does not access the local filesystem or private repositories.

## Validation

```text
npm test
npm run check
```

The tests cover GitHub repository input parsing and evidence-based audit report generation.

## Structure

- `super-agent/dashboard/` — static dashboard and client-side audit engine
- `super-agent/MASTER.md` — system mission and audit rules
- `super-agent/ORCHESTRATOR.md` — audit orchestration workflow
- `super-agent/agents/` — auditor roles
- `super-agent/skills/` — reusable audit skills
- `super-agent/templates/` and `super-agent/workflows/` — reporting and workflow artifacts